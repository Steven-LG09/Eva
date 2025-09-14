import { Component, OnInit, OnDestroy, AfterViewInit, Inject, PLATFORM_ID, ViewChild, ElementRef, QueryList, ViewChildren } from '@angular/core';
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
  selector: 'app-evaluation',
  imports: [CommonModule, RouterModule, FormsModule, DragDropModule, SafeUrlPipe],
  templateUrl: './evaluation.component.html',
  styleUrl: './evaluation.component.css'
})

export class EvaluationComponent implements OnInit, OnDestroy, AfterViewInit {
  @ViewChild('canvas') canvasRef!: ElementRef<HTMLCanvasElement>;
  @ViewChild('imagenContainer', { static: false }) imagenContainer!: ElementRef;
  @ViewChildren('inputRef') inputs!: QueryList<ElementRef>;
  @ViewChild('titleName') titleName!: ElementRef;
  @ViewChild('time') time!: ElementRef;

  private LeaderLine: any | null = null;
  private colores = ['red', 'green', 'blue', 'orange', 'purple', 'teal'];
  private indiceColor = 0;
  private timerInterval: any;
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
  resultadosFinales: any[] = [];
  remainingTime!: number; // in seconds
  displayTime: string = '';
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
  buttonCreate = true;
  loading = false;
  studentName: string = '';
  groupName: string = '';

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

          // 🔥 Pedir la sesión al backend
          this.http.get<any>(`http://localhost:3000/evaluacion/${this.titulo}/sesion`, {
            headers: {
              Authorization: `Bearer ${localStorage.getItem("token")}` // 👈 tu token
            }
          }).subscribe({
            next: (sesion) => {
              const now = Date.now();
              const elapsed = Math.floor((now - sesion.startTime) / 1000); // segundos transcurridos
              this.remainingTime = this.evaluacion.time * 60 - elapsed;

              if (this.remainingTime <= 0) {
                alert("⏰ Se acabó el tiempo de la evaluación");
                this.guardarEvaluacion(this.studentName, this.groupName);

                this.http.delete(`http://localhost:3000/evaluacion/${this.titulo}/finalizar`, {
                  headers: { Authorization: `Bearer ${localStorage.getItem("token")}` }
                }).subscribe({
                  next: () => console.log("Sesión eliminada"),
                  error: (err) => console.error("Error eliminando sesión:", err)
                });
              } else {
                this.startTimer();
              }
            },
            error: (err) => {
              console.error("No se encontró sesión activa:", err);
              this.router.navigate(['/']);
            }
          });

        },
        error: () => {
          this.error = 'Error al cargar la evaluación';
          this.cargando = false;
        }
      });
  }

  ngOnDestroy(): void {
    if (this.timerInterval) {
      clearInterval(this.timerInterval);
    }
  }

  startTimer() {
    this.updateDisplayTime();

    this.timerInterval = setInterval(() => {
      if (this.remainingTime > 0) {
        this.remainingTime--;
        this.updateDisplayTime();
      } else {
        clearInterval(this.timerInterval);
        // 🔔 When the timer hits 0, do your "end evaluation" logic
        alert('⏰ Se acabó el tiempo de la evaluación');

        this.guardarEvaluacion(this.studentName, this.groupName);
      }
    }, 1000);
  }

  updateDisplayTime() {
    const minutes = Math.floor(this.remainingTime / 60);
    const seconds = this.remainingTime % 60;
    this.displayTime = `${this.pad(minutes)}:${this.pad(seconds)}`;
  }

  pad(value: number): string {
    return value < 10 ? '0' + value : value.toString();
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

  async guardarEvaluacion(studentName: string, groupName: string) {
    this.buttonCreate = false;
    this.loading = true;
    const titleText = this.titleName.nativeElement.innerText;
    const time = this.time.nativeElement.innerText;
    // Asignar valores por defecto si están vacíos
    const finalName = studentName && studentName.trim() ? studentName : 'Sin Nombre';
    const finalGroup = groupName && groupName.trim() ? groupName : 'Sin Grupo';

    if (!studentName.trim()) {
      alert("Escriba su Nombre");
      this.buttonCreate = true;
      this.loading = false;
      return;
    }

    if (!groupName) { // <-- here we check the value
      alert("Seleccione un Grupo");
      this.buttonCreate = true;
      this.loading = false;
      return;
    }

    this.resultadosFinales = this.evaluacion.preguntas.map((pregunta: any, index: any) => {

      switch (pregunta.tipo) {
        case 'seleccion-multiple':
          const opcionSeleccionada = pregunta.contenido.opciones[this.respuestas[index]];
          return {
            tipo: pregunta.tipo,
            enunciado: pregunta.contenido.enunciado,
            opciones: pregunta.contenido.opciones,
            respuesta: {
              index: this.respuestas[index],
              texto: opcionSeleccionada?.texto
            }
          };

        case 'respuesta-corta':
          return {
            tipo: pregunta.tipo,
            enunciado: pregunta.contenido.enunciado,
            respuesta: this.respuestas[index] || ''  // El texto escrito en el textarea
          };

        case 'arrastrar-y-soltar':
          return {
            tipo: pregunta.tipo,
            enunciado: pregunta.contenido.enunciado,
            categorias: (pregunta.contenido.categorias ?? []).map((categoria: any) => ({
              texto: categoria.texto,
              items: (categoria.items ?? []).map((item: any) => ({
                texto: item.texto
              }))
            })),

            itemsSinAsignar: pregunta.contenido.items.map((item: any) => ({
              texto: item.texto
            }))
          };

        case 'completar-espacios':
          // Buscar solo los inputs de ESTA pregunta
          const inputsPregunta = this.inputs.toArray();
          const valores = inputsPregunta.map(ref => ref.nativeElement.value);

          return {
            tipo: pregunta.tipo,
            enunciado: pregunta.contenido.enunciado,
            partes: pregunta.partes,
            respuestas: valores
          };

        case 'emparejamiento':
          return {
            tipo: pregunta.tipo,
            enunciado: pregunta.contenido.enunciado,
            conexiones: this.respuestas[index] || []
          };

        case 'imagen_interactiva':
          return {
            tipo: pregunta.tipo,
            enunciado: pregunta.contenido.enunciado,
            imagenUrl: pregunta.contenido.imagenFile,
            zonas: this.zonas.map(z => ({
              nombre: z.nombre,
              x: z.x,
              y: z.y,
              width: z.width,
              height: z.height
            }))
          };

        case 'audio-video':
          return {
            tipo: pregunta.tipo,
            enunciado: pregunta.contenido.enunciado,
            url: pregunta.contenido.url,
            respuesta: pregunta.respuesta || ''
          };

        case 'canva':
          return {
            tipo: pregunta.tipo,
            enunciado: pregunta.contenido.enunciado,
            dibujo: this.getCanvasData(pregunta.id) // 🔹 método que convierte el canvas a imagen/base64
          };

        default:
          return { tipo: pregunta.tipo, respuesta: this.respuestas[index] };
      }
    });

    const preguntasProcesadas = await Promise.all(
      this.resultadosFinales.map(async (pregunta) => {
        if (pregunta.tipo === "canva") {
          const base64Data = pregunta.dibujo; // tu canvas en base64
          if (base64Data) {
            const file = this.base64ToFile(base64Data, `canva_${pregunta.enunciado}.png`);
            const formData = new FormData();
            formData.append("file", file);

            const res: any = await this.http
              .post("http://localhost:3000/upload", formData,
                { headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } }
              )
              .toPromise();

            return {
              ...pregunta,
              dibujo: res.url, // reemplaza base64 por URL final
            };
          }
        }

        return pregunta; // si no aplica
      })
    );

    const evaluacion = {
      titulo: titleText,
      nombre: finalName,
      grupo: finalGroup,
      time: time,
      fecha: new Date(),
      estado: "Finalizada",
      preguntas: preguntasProcesadas
    };

    this.http.post('http://localhost:3000/resultEva', evaluacion,
      { headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } }
    )
      .subscribe({
        next: () => {
          alert('Evaluación guardada con éxito 🚀');

          this.http.delete(`http://localhost:3000/evaluacion/${this.titulo}/finalizar`, {
            headers: { Authorization: `Bearer ${localStorage.getItem("token")}` }
          }).subscribe({
            next: () => console.log("Sesión eliminada"),
            error: (err) => console.error("Error eliminando sesión:", err)
          });

          this.loading = false;
          this.buttonCreate = true;
          this.resetEvaluacion();
          this.router.navigate(['/']);
        },
        error: (err) => {
          console.error('Error al guardar:', err);
          this.loading = false;
          this.buttonCreate = true;
        }
      });


  }

  getCanvasData(id: string): string {
    const canvas = document.querySelector<HTMLCanvasElement>(`#canvas-${id}`);
    return canvas ? canvas.toDataURL('image/png') : '';
  }

  base64ToFile(dataUrl: string, filename: string): File {
    const arr = dataUrl.split(',');
    const mime = arr[0].match(/:(.*?);/)![1];
    const bstr = atob(arr[1]);
    let n = bstr.length;
    const u8arr = new Uint8Array(n);

    while (n--) {
      u8arr[n] = bstr.charCodeAt(n);
    }

    return new File([u8arr], filename, { type: mime });
  }

  resetEvaluacion() {
    // Vaciar respuestas
    this.respuestas = [];

    // Vaciar inputs de completar espacios
    if (this.inputs) {
      this.inputs.forEach(ref => (ref.nativeElement.value = ""));
    }

    // Reiniciar zonas de imagen interactiva
    this.zonas = [];

    // Reiniciar canvas
    if (this.canvasRef) {
      const canvasEl = this.canvasRef.nativeElement;
      const ctx = canvasEl.getContext("2d");
      if (ctx) {
        ctx.clearRect(0, 0, canvasEl.width, canvasEl.height);
      }
    }

    // Eliminar todas las líneas creadas con LeaderLine
    this.conexiones.forEach(c => {
      if (c.line) {
        c.line.remove(); // 👈 método de LeaderLine
      }
    });

    // Vaciar conexiones
    this.conexiones = [];

    // Reiniciar el contador de colores
    this.indiceColor = 0;
  }
}

