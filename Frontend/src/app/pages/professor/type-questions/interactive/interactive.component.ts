import { Component, ElementRef, ViewChild, Input} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { CdkDragEnd, DragDropModule } from '@angular/cdk/drag-drop';
import { DomSanitizer } from '@angular/platform-browser';
import { PreguntaImagenInteractiva } from '../../create/create.component';

@Component({
  standalone: true,
  selector: 'app-interactive',
  imports: [CommonModule, FormsModule, DragDropModule],
  templateUrl: './interactive.component.html',
  styleUrl: './interactive.component.css'
})
export class InteractiveComponent {
  @Input() pregunta: any;

  enunciado: string = '';
  imagenFile: string = 'presentation.png'; // ruta por defecto
  imagenFileReal?: File;
  zonas: { x: number; y: number; width: number; height: number; nombre: string }[] = [];


  @ViewChild('imagenContainer', { static: false }) imagenContainer!: ElementRef;

  private resizing: boolean = false;
  private resizeIndex: number = -1;
  private startX: number = 0;
  private startY: number = 0;
  private startWidth: number = 0;
  private startHeight: number = 0;

  constructor(public sanitizer: DomSanitizer) { }

  // Maneja la carga de imagen personalizada
  onFileSelected(event: any): void {
    const file = event.target.files[0];

    if (file) {
      const url = URL.createObjectURL(file);

      this.imagenFile = url; // ahora es string 
      this.imagenFileReal = file;
    }
  }


  onDragEnded(event: CdkDragEnd, index: number): void {
    const { x, y } = event.source.getFreeDragPosition();

    // Actualiza la posición absoluta sumando el translate aplicado
    this.zonas[index].x += x;
    this.zonas[index].y += y;

    // Reinicia el translate para evitar acumulaciones
    event.source.reset();
  }


  agregarZona(event: MouseEvent): void {
    const target = event.target as HTMLElement;

    // Evitar crear zona si el clic fue sobre una ya existente
    if (target.classList.contains('zona') || target.closest('.zona')) {
      return;
    }

    // Asegurar que el clic fue sobre la imagen
    if (target.tagName !== 'IMG') {
      return;
    }

    const img = this.imagenContainer.nativeElement.querySelector('img');
    const rect = img.getBoundingClientRect();

    // Coordenadas relativas al contenedor de la imagen
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;

    const nuevaZona = {
      x: x,
      y: y,
      width: 80,
      height: 50,
      nombre: ''
    };

    this.zonas.push(nuevaZona);
  }

  // Actualiza la posición después de hacer drag
  actualizarPosicion(event: any, index: number): void {
    const { x, y } = event.source.getFreeDragPosition();
    this.zonas[index].x = x;
    this.zonas[index].y = y;
  }

  // Elimina una zona
  eliminarZona(index: number): void {
    this.zonas.splice(index, 1);
  }

  // Inicia redimensionamiento al hacer clic en el resizer
  iniciarResize(event: MouseEvent, index: number): void {
    event.stopPropagation(); // Evita que se cree otra zona
    this.resizing = true;
    this.resizeIndex = index;

    this.startX = event.clientX;
    this.startY = event.clientY;
    this.startWidth = this.zonas[index].width;
    this.startHeight = this.zonas[index].height;

    // Escucha el movimiento del mouse mientras se redimensiona
    document.addEventListener('mousemove', this.resizingHandler);
    document.addEventListener('mouseup', this.finalizarResize);
  }

  // Handler de movimiento mientras se hace resize
  private resizingHandler = (event: MouseEvent): void => {
    if (!this.resizing || this.resizeIndex === -1) return;

    const dx = event.clientX - this.startX;
    const dy = event.clientY - this.startY;

    this.zonas[this.resizeIndex].width = Math.max(30, this.startWidth + dx);
    this.zonas[this.resizeIndex].height = Math.max(20, this.startHeight + dy);
  };

  // Finaliza el resize
  private finalizarResize = (): void => {
    this.resizing = false;
    this.resizeIndex = -1;
    document.removeEventListener('mousemove', this.resizingHandler);
    document.removeEventListener('mouseup', this.finalizarResize);
  };

  // Lógica al enviar el formulario
  obtenerPreguntaFinal(): PreguntaImagenInteractiva {
    return {
      enunciado: this.enunciado,
      imagenFile: this.imagenFile,
      imagenFileReal: this.imagenFileReal,
      zonas: this.zonas
    };
  }
}
