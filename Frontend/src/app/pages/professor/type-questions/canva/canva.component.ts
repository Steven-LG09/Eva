import { Component, ViewChild, ElementRef, AfterViewInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { PreguntaCanva } from '../../create/create.component';


@Component({
  standalone: true,
  selector: 'app-canva',
  imports: [CommonModule, FormsModule],
  templateUrl: './canva.component.html',
  styleUrl: './canva.component.css'
})
export class CanvaComponent implements AfterViewInit {
  @ViewChild('canvas', { static: false }) canvasRef!: ElementRef<HTMLCanvasElement>;
  private ctx!: CanvasRenderingContext2D;
  private drawing = false;
  private startX = 0;
  private startY = 0;
  private snapshot!: ImageData;

  enunciado: string = '';

  tool: 'pencil' | 'eraser' | 'rectangle' | 'circle' | 'line' | 'triangle' | 'arrow' | 'ellipse' | 'pentagon' = 'pencil';
  strokeColor: string = '#000000';
  lineWidth: number = 2;
  fillShape: boolean = false;

  ngAfterViewInit(): void {
    this.ctx = this.canvasRef.nativeElement.getContext('2d')!;
    this.addCanvasEvents();
  }

  setTool(tool: 'pencil' | 'eraser' | 'rectangle' | 'circle' | 'line' | 'triangle' | 'arrow' | 'ellipse' | 'pentagon') {
    this.tool = tool;
  }

  private addCanvasEvents() {
    const canvas = this.canvasRef.nativeElement;

    canvas.addEventListener('mousedown', (e) => {
      this.drawing = true;
      this.startX = e.offsetX;
      this.startY = e.offsetY;

      if (['pencil', 'eraser'].includes(this.tool)) {
        this.ctx.beginPath();
        this.ctx.moveTo(this.startX, this.startY);
      }

      this.snapshot = this.ctx.getImageData(0, 0, canvas.width, canvas.height);
    });

    canvas.addEventListener('mousemove', (e) => {
      if (!this.drawing) return;
      const x = e.offsetX;
      const y = e.offsetY;

      if (this.tool === 'pencil') {
        this.ctx.strokeStyle = this.strokeColor;
        this.ctx.lineWidth = this.lineWidth;
        this.ctx.lineTo(x, y);
        this.ctx.stroke();
      } else if (this.tool === 'eraser') {
        this.ctx.strokeStyle = '#ffffff';
        this.ctx.lineWidth = this.lineWidth + 5;
        this.ctx.lineTo(x, y);
        this.ctx.stroke();
      } else {
        this.ctx.putImageData(this.snapshot, 0, 0);
        this.ctx.lineWidth = this.lineWidth;
        this.ctx.strokeStyle = this.strokeColor;
        this.ctx.fillStyle = this.strokeColor;

        if (this.tool === 'rectangle') {
          const width = x - this.startX;
          const height = y - this.startY;
          this.fillShape ? this.ctx.fillRect(this.startX, this.startY, width, height)
            : this.ctx.strokeRect(this.startX, this.startY, width, height);

        } else if (this.tool === 'circle') {
          const radius = Math.sqrt((x - this.startX) ** 2 + (y - this.startY) ** 2);
          this.ctx.beginPath();
          this.ctx.arc(this.startX, this.startY, radius, 0, Math.PI * 2);
          this.fillShape ? this.ctx.fill() : this.ctx.stroke();

        } else if (this.tool === 'line') {
          this.ctx.beginPath();
          this.ctx.moveTo(this.startX, this.startY);
          this.ctx.lineTo(x, y);
          this.ctx.stroke();

        } else if (this.tool === 'triangle') {
          this.ctx.beginPath();
          this.ctx.moveTo(this.startX, this.startY);
          this.ctx.lineTo(x, y);
          this.ctx.lineTo(this.startX * 2 - x, y); // simétrico
          this.ctx.closePath();
          this.fillShape ? this.ctx.fill() : this.ctx.stroke();

        } else if (this.tool === 'arrow') {
          this.ctx.beginPath();
          this.ctx.moveTo(this.startX, this.startY);
          this.ctx.lineTo(x, y);
          this.ctx.stroke();

          const angle = Math.atan2(y - this.startY, x - this.startX);
          const headLength = 10;
          this.ctx.beginPath();
          this.ctx.moveTo(x, y);
          this.ctx.lineTo(x - headLength * Math.cos(angle - Math.PI / 6),
            y - headLength * Math.sin(angle - Math.PI / 6));
          this.ctx.lineTo(x - headLength * Math.cos(angle + Math.PI / 6),
            y - headLength * Math.sin(angle + Math.PI / 6));
          this.ctx.lineTo(x, y);
          this.ctx.closePath();
          this.fillShape ? this.ctx.fill() : this.ctx.stroke();

        } else if (this.tool === 'ellipse') {
          const radiusX = Math.abs(x - this.startX) / 2;
          const radiusY = Math.abs(y - this.startY) / 2;
          this.ctx.beginPath();
          this.ctx.ellipse((this.startX + x) / 2, (this.startY + y) / 2,
            radiusX, radiusY, 0, 0, Math.PI * 2);
          this.fillShape ? this.ctx.fill() : this.ctx.stroke();

        } else if (this.tool === 'pentagon') {
          const radius = Math.sqrt((x - this.startX) ** 2 + (y - this.startY) ** 2);
          const sides = 5;
          this.ctx.beginPath();
          for (let i = 0; i < sides; i++) {
            const angle = (i * 2 * Math.PI) / sides - Math.PI / 2;
            const px = this.startX + radius * Math.cos(angle);
            const py = this.startY + radius * Math.sin(angle);
            i === 0 ? this.ctx.moveTo(px, py) : this.ctx.lineTo(px, py);
          }
          this.ctx.closePath();
          this.fillShape ? this.ctx.fill() : this.ctx.stroke();
        }
      }
    });

    canvas.addEventListener('mouseup', () => {
      this.drawing = false;
    });
  }

  obtenerPreguntaFinal(): PreguntaCanva {
    return {
      enunciado: this.enunciado
    };
  }
}
