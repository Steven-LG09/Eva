import { Component, OnInit, AfterViewInit, Inject, PLATFORM_ID, ViewChild, ElementRef, QueryList, ViewChildren } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { RouterModule, ActivatedRoute, Router } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { DragDropModule, CdkDragEnd } from '@angular/cdk/drag-drop';
import { SafeUrlPipe } from '../../pipes/safe-url.pipe';

interface ParteTexto {
  tipo: 'texto' | 'input';
  valor?: string;
}

@Component({
  standalone: true,
  selector: 'app-preview',
  imports: [CommonModule, RouterModule, FormsModule, DragDropModule, SafeUrlPipe],
  templateUrl: './preview.component.html',
  styleUrl: './preview.component.css'
})
export class PreviewComponent implements OnInit, AfterViewInit{
  @ViewChild('canvas') canvasRef!: ElementRef<HTMLCanvasElement>;
  @ViewChild('imagenContainer', { static: false }) imagenContainer!: ElementRef;

  private LeaderLine: any | null = null;
  private colores = ['red', 'green', 'blue', 'orange', 'purple', 'teal'];
  private indiceColor = 0;
  private ctx!: CanvasRenderingContext2D;
  private drawing = false;
  private startX = 0;
  private startY = 0;
  private snapshot!: ImageData;
  private resizing: boolean = false;
  private resizeIndex: number = -1;
  private startXImage: number = 0;
  private startYImage: number = 0;
  private startWidth: number = 0;
  private startHeight: number = 0;

  titulo!: string;
  evaluacion: any;
  cargando = true;
  error: string | null = null;
  respuestas: any[] = [];
  draggedItem: any = null;
  pregunta: any = {};
  paresDesordenados: any[] = [];
  seleccionActual: any = null;
  conexiones: any[] = [];
  tool: 'pencil' | 'eraser' | 'rectangle' | 'circle' | 'line' | 'triangle' | 'arrow' | 'ellipse' | 'pentagon' = 'pencil';
  strokeColor: string = '#000000';
  lineWidth: number = 2;
  fillShape: boolean = false;
  zonas: { x: number; y: number; width: number; height: number; nombre: string }[] = [];
  preguntaCE: any[] = [
    {
      tipo: 'completar-espacios',
      contenido: { enunciado: 'Completa las palabras faltantes:' },
      partes: [
        { tipo: 'texto', valor: 'La capital de ' },
        { tipo: 'input' },
        { tipo: 'texto', valor: ' es ' },
        { tipo: 'input' }
      ]
    }
  ];

  constructor(
    private route: ActivatedRoute,
    private http: HttpClient,
    @Inject(PLATFORM_ID) private platformId: Object,
    private router: Router
  ) { }

  async ngAfterViewInit(): Promise<void> {
    // Bloque LeaderLine
    if (isPlatformBrowser(this.platformId)) {
      const mod = await import('leader-line-new');
      this.LeaderLine = mod.default || (mod as any); // compat
    }
  }

  ngAfterViewChecked(): void {
    if (this.canvasRef && !this.ctx) {
      this.ctx = this.canvasRef.nativeElement.getContext('2d', { willReadFrequently: true })!;
      this.addCanvasEvents();
    }
  }


  procesarPregunta(pregunta: any): ParteTexto[] {
    const partes: ParteTexto[] = [];
    let restante = pregunta.contenido.textoOriginal;

    pregunta.contenido.respuestas.forEach((respuesta: string) => {
      const index = restante.indexOf(respuesta);
      if (index !== -1) {
        if (index > 0) {
          partes.push({ tipo: 'texto', valor: restante.substring(0, index) });
        }
        partes.push({ tipo: 'input' }); // aquí el input
        restante = restante.substring(index + respuesta.length);
      }
    });

    if (restante.length > 0) {
      partes.push({ tipo: 'texto', valor: restante });
    }

    return partes;
  }

  ngOnInit(): void {
    this.titulo = this.route.snapshot.paramMap.get('titulo') || '';
    this.obtenerEvaluacion();

  }

  obtenerEvaluacion() {
    this.http.get<any>(`http://localhost:3000/evaluacion/${this.titulo}`,
      { headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } }
    )
      .subscribe({
        next: (data) => {
          this.evaluacion = data;
          this.cargando = false;


          this.evaluacion.preguntas.forEach((pregunta: any) => {
            if (pregunta.tipo === 'completar-espacios') {
              pregunta.partes = this.procesarPregunta(pregunta);
            }

            if (pregunta.tipo === 'emparejamiento' && pregunta.contenido) {
              const pares = pregunta.contenido.pares;
              pregunta.paresDesordenados = this.shuffle([...pares]);
            }
          });

        },
        error: () => {
          this.error = 'Error al cargar la evaluación';
          this.cargando = false;
        }
      });
  }

  // Guardar el ítem que se arrastra
  onDragStart(event: DragEvent, item: any) {
    // Guardar el objeto como JSON válido
    event.dataTransfer?.setData("application/json", JSON.stringify(item));
  }

  // Evitar que se bloquee el drop
  onDragOver(event: DragEvent) {
    event.preventDefault(); // necesario para permitir drop
  }

  // Colocar el ítem en la categoría correspondiente
  onDrop(event: DragEvent, categoria: any, pregunta: any) {
    event.preventDefault();

    // Recuperar el objeto como JSON
    const itemData = event.dataTransfer?.getData("application/json");
    if (!itemData) return;

    const item = JSON.parse(itemData); // ← aquí ya no debería romper

    // Inicializar items de la categoría si no existen
    if (!categoria.items) {
      categoria.items = [];
    }

    // Agregar el item a la categoría
    categoria.items.push(item);

    // Quitar el item de los disponibles
    pregunta.contenido.items = pregunta.contenido.items.filter(
      (i: any) => i.texto !== item.texto
    );
  }

  removeItemFromCategory(item: any, categoria: any, pregunta: any) {
    // Quitar el ítem de la categoría
    categoria.items = categoria.items.filter((i: any) => i.texto !== item.texto);

    // Volver a agregarlo a los items disponibles
    if (!pregunta.contenido.items) {
      pregunta.contenido.items = [];
    }
    pregunta.contenido.items.push(item);
  }

  dividirTexto(texto: string, respuestas: string[]) {
    const partes: { tipo: 'texto' | 'input'; valor?: string }[] = [];
    let restante = texto;

    respuestas.forEach(respuesta => {
      const index = restante.indexOf(respuesta);
      if (index !== -1) {
        // texto antes de la respuesta
        if (index > 0) {
          partes.push({ tipo: 'texto', valor: restante.substring(0, index) });
        }
        // en lugar de la respuesta -> input
        partes.push({ tipo: 'input' });
        // continuar con el texto después de la respuesta
        restante = restante.substring(index + respuesta.length);
      }
    });

    // lo que quede al final como texto
    if (restante.length > 0) {
      partes.push({ tipo: 'texto', valor: restante });
    }

    return partes;
  }

  shuffle(array: any[]) {
    return array.sort(() => Math.random() - 0.5);
  }

  seleccionar(lado: 'A' | 'B', valor: string, i: number, j: number) {
    const id = `${lado}-${i}-${j}`;

    if (!this.seleccionActual) {
      // Guardamos la primera selección
      this.seleccionActual = { lado, valor, id };
    } else {
      if (this.seleccionActual.lado !== lado) {
        const origenEl = document.querySelector(
          `[data-id="${this.seleccionActual.id}"]`
        );
        const destinoEl = document.querySelector(`[data-id="${id}"]`);

        if (origenEl && destinoEl) {
          // ✅ Verificar si este origen ya está conectado
          const existeConexion = this.conexiones.some(
            (c) => c.origenId === this.seleccionActual.id
          );

          if (!existeConexion) {
            // Guardamos la conexión entre izquierda y derecha
            this.dibujarLinea(
              origenEl,
              destinoEl,
              this.seleccionActual.valor, // texto del lado A
              valor,                      // texto del lado B (corregido aquí)
              this.seleccionActual.id,
              id,
              i
            );
          } else {
            alert("⚠️ Este elemento ya está conectado.");
          }
        }

        this.seleccionActual = null; // reset
      }
    }
  }

  dibujarLinea(origenEl: Element, destinoEl: Element, origenItem: any, destinoItem: any, origenId: string, destinoId: string, index: number
  ) {
    const color = this.colores[this.indiceColor % this.colores.length];
    this.indiceColor++;

    const line = new this.LeaderLine(origenEl, destinoEl, {
      color,
      size: 3,
      path: 'straight',
      startPlug: 'disc',
      endPlug: 'arrow3',
    });

    // Guardar en conexiones para dibujarlas en pantalla
    this.conexiones.push({
      origen: origenItem,
      destino: destinoItem,
      origenId,
      destinoId,
      line
    });

    // ✅ Guardar también en respuestas[index]
    this.respuestas[index] = this.respuestas[index] || [];
    this.respuestas[index].push({
      origen: origenId,
      destino: destinoId,
      izquierda: origenItem,
      derecha: destinoItem
    });
  }

  reiniciarConexiones(index: number) {
    // Eliminar visualmente las líneas
    this.conexiones.forEach(c => c.line.remove());

    // Vaciar lista de conexiones
    this.conexiones = [];

    // Vaciar también las respuestas para esta pregunta en particular
    this.respuestas[index] = [];

    // Resetear selección actual
    this.seleccionActual = null;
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

    this.startXImage = event.clientX;
    this.startYImage = event.clientY;
    this.startWidth = this.zonas[index].width;
    this.startHeight = this.zonas[index].height;

    // Escucha el movimiento del mouse mientras se redimensiona
    document.addEventListener('mousemove', this.resizingHandler);
    document.addEventListener('mouseup', this.finalizarResize);
  }

  // Handler de movimiento mientras se hace resize
  private resizingHandler = (event: MouseEvent): void => {
    if (!this.resizing || this.resizeIndex === -1) return;

    const dx = event.clientX - this.startXImage;
    const dy = event.clientY - this.startYImage;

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

  getCanvasData(id: string): string {
    const canvas = document.querySelector<HTMLCanvasElement>(`#canvas-${id}`);
    return canvas ? canvas.toDataURL('image/png') : '';
  }

  evaBack(){
    // Eliminar todas las líneas creadas con LeaderLine
    this.conexiones.forEach(c => {
      if (c.line) {
        c.line.remove(); // 👈 método de LeaderLine
      }
    });
    
    // Vaciar conexiones
    this.conexiones = [];

    this.router.navigate(['/infoEva', this.evaluacion.titulo]);


  }

}
