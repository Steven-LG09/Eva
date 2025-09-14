import { Component, OnInit } from '@angular/core';
import { ActivatedRoute, RouterModule, Router } from '@angular/router';
import { HttpClient, HttpClientModule } from '@angular/common/http';
import { CommonModule } from '@angular/common';
import { SafeUrlPipe } from '../../pipes/safe-url.pipe';
import { FormsModule } from '@angular/forms';
import { Pregunta, PreguntaSeleccionMultiple, PreguntaImagenInteractiva, PreguntaAudioVideo, PreguntaCanva, PreguntaEmparejamiento, PreguntaRespuestaCorta, PreguntaArrastrarSoltar, PreguntaCompletarEspacios } from '../create/create.component';
import { EvaluacionService } from '../../services/evaluacion-service';
import { DragDropModule, CdkDragEnd } from '@angular/cdk/drag-drop';

@Component({
  selector: 'app-info-eva',
  standalone: true,
  imports: [HttpClientModule, CommonModule, SafeUrlPipe, RouterModule, FormsModule, DragDropModule],
  templateUrl: './info-eva.component.html',
  styleUrl: './info-eva.component.css'
})
export class InfoEvaComponent implements OnInit {
  titulo!: string;
  evaluacion: any;
  cargando = true;
  error: string | null = null;
  preguntas: Pregunta[] = [];
  editButton = true;
  evaluacionId: string = 'id-de-la-evaluacion';
  resizing: boolean = false;
  resizeIndex: number = -1;
  startX: number = 0;
  startY: number = 0;
  startWidth: number = 0;
  startHeight: number = 0;
  preguntaResizing: any = null; // 

  constructor(
    private route: ActivatedRoute,
    private http: HttpClient,
    private evaluacionService: EvaluacionService,
    private router: Router
  ) { }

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
          this.evaluacionId = data.id;
          this.cargando = false;

          this.evaluacion.preguntas.forEach((p: any) => p.editando = false);
        },
        error: () => {
          this.error = 'Error al cargar la evaluación';
          this.cargando = false;
        }
      });
  }

  // 🔹 Type guard para selección múltiple
  isSeleccionMultiple(
    contenido: Pregunta['contenido']
  ): contenido is PreguntaSeleccionMultiple {
    return (contenido as PreguntaSeleccionMultiple).opciones !== undefined;
  }

  // 🔹 Type guard para respuesta corta
  isShortAnswer(
    contenido: Pregunta['contenido']
  ): contenido is PreguntaRespuestaCorta {
    return (contenido as PreguntaRespuestaCorta).enunciado !== undefined;
  }

  // 🔹 Type guard para arrastrar y soltar
  isDragAndDrop(
    contenido: Pregunta['contenido']
  ): contenido is PreguntaArrastrarSoltar {
    return (
      (contenido as PreguntaArrastrarSoltar).categorias !== undefined &&
      (contenido as PreguntaArrastrarSoltar).items !== undefined
    );
  }

  // 🔹 Type guard para completar espacios
  isFillBlanks(
    contenido: Pregunta['contenido']
  ): contenido is PreguntaCompletarEspacios {
    return (
      (contenido as PreguntaCompletarEspacios).textoOriginal !== undefined &&
      Array.isArray((contenido as PreguntaCompletarEspacios).respuestas)
    );
  }

  // 🔹 Type guard para emparejamiento
  isMatching(
    contenido: Pregunta['contenido']
  ): contenido is PreguntaEmparejamiento {
    return (
      (contenido as PreguntaEmparejamiento).enunciado !== undefined &&
      Array.isArray((contenido as PreguntaEmparejamiento).pares) &&
      (contenido as PreguntaEmparejamiento).pares.every(
        (par) => par.izquierda !== undefined && par.derecha !== undefined
      )
    );
  }

  // 🔹 Type guard para canva
  isCanva(
    contenido: Pregunta['contenido']
  ): contenido is PreguntaCanva {
    return (contenido as PreguntaCanva).enunciado !== undefined;
  }

  // 🔹 Type guard para audio-video
  isAudioVideo(
    contenido: Pregunta['contenido']
  ): contenido is PreguntaAudioVideo {
    return (
      (contenido as PreguntaAudioVideo).enunciado !== undefined &&
      (contenido as PreguntaAudioVideo).url !== undefined
    );
  }

  isImagenInteractiva(
    pregunta: Pregunta
  ): pregunta is Pregunta & { contenido: PreguntaImagenInteractiva } {
    return (
      pregunta.tipo === 'imagen_interactiva' &&
      pregunta.contenido !== undefined &&
      (pregunta.contenido as PreguntaImagenInteractiva).zonas !== undefined
    );
  }

  // Cambia a modo edición
  editarPregunta(pregunta: Pregunta) {
    pregunta.editando = true;
    this.editButton = false;
  }

  guardarEdicion(pregunta: Pregunta, i: number) {
    // 🔹 Hacemos una copia de la pregunta sin la propiedad 'editando'
    const { editando, ...preguntaSinEditando } = pregunta;

    this.evaluacionService
      .actualizarPregunta(this.evaluacionId, i, preguntaSinEditando)
      .subscribe({
        next: () => {
          pregunta.editando = false; // Solo en frontend
          this.editButton = true;
          alert("Ha sido Editada con éxito");
        },
        error: (err) => {
          console.error("Error al actualizar:", err);
          pregunta.editando = false; // Aseguramos salir del modo edición
          this.editButton = true;
          alert("Error al Editar");
        }
      });
  }


  // Cancela edición y vuelve a vista normal
  cancelarEdicion(pregunta: Pregunta) {
    pregunta.editando = false;
    this.editButton = true;
  }

  onDragEnded(event: CdkDragEnd, pregunta: Pregunta, zonaIndex: number): void {
    const { x, y } = event.source.getFreeDragPosition();

    if (pregunta.tipo === 'imagen_interactiva') {
      const contenido = pregunta.contenido as PreguntaImagenInteractiva;

      if (contenido.zonas[zonaIndex]) {
        contenido.zonas[zonaIndex].x += x;
        contenido.zonas[zonaIndex].y += y;
      }

      // Reset para que no acumule
      event.source.reset();
    }
  }

  onResizeEnd(event: any, pregunta: Pregunta, zonaIndex: number): void {
    if (pregunta.tipo === 'imagen_interactiva') {
      const contenido = pregunta.contenido as PreguntaImagenInteractiva;
      const zona = contenido.zonas[zonaIndex];

      if (zona) {
        zona.width = event.rectangle.width;
        zona.height = event.rectangle.height;
      }
    }
  }

  // Inicia el resize
  iniciarResize(event: MouseEvent, pregunta: Pregunta, zonaIndex: number): void {
    event.stopPropagation(); // Evita que se dispare drag o crear otra zona
    if (!this.isImagenInteractiva(pregunta)) return; // ✅ validación

    this.resizing = true;
    this.resizeIndex = zonaIndex;
    this.preguntaResizing = pregunta;

    this.startX = event.clientX;
    this.startY = event.clientY;

    this.startWidth = pregunta.contenido.zonas[zonaIndex].width;
    this.startHeight = pregunta.contenido.zonas[zonaIndex].height;

    // Escuchar el movimiento del mouse
    document.addEventListener('mousemove', this.resizingHandler);
    document.addEventListener('mouseup', this.finalizarResize);
  }

  // Handler del movimiento
  private resizingHandler = (event: MouseEvent): void => {
    if (!this.resizing || this.resizeIndex === -1 || !this.preguntaResizing) return;
    if (!this.isImagenInteractiva(this.preguntaResizing)) return; // ✅ validación

    const dx = event.clientX - this.startX;
    const dy = event.clientY - this.startY;

    this.preguntaResizing.contenido.zonas[this.resizeIndex].width = Math.max(30, this.startWidth + dx);
    this.preguntaResizing.contenido.zonas[this.resizeIndex].height = Math.max(20, this.startHeight + dy);
  };

  // Finalizar resize
  private finalizarResize = (): void => {
    this.resizing = false;
    this.resizeIndex = -1;
    this.preguntaResizing = null;

    document.removeEventListener('mousemove', this.resizingHandler);
    document.removeEventListener('mouseup', this.finalizarResize);
  };

  eliminarEvaluacion() {
    if (confirm(`¿Seguro que deseas eliminar la evaluación "${this.titulo}"?`)) {
      this.http.delete<any>(`http://localhost:3000/evaluacionDelete/${this.titulo}`,
        { headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } }
      )
        .subscribe({
          next: () => {
            alert('Evaluación eliminada con éxito');
            // Opcional: redirigir a la lista
            this.router.navigate(['/main']);
          },
          error: (err) => {
            console.error(err);
            alert('Error al eliminar la evaluación');
          }
        });
    }
  }

  toggleEstadoEvaluacion() {
    const nuevoEstado = this.evaluacion.estado === 'Activada' ? 'Desactivada' : 'Activada';

    this.http.put(`http://localhost:3000/evaluation/${this.evaluacion.titulo}/estado`, { estado: nuevoEstado },
      { headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } }
    )
      .subscribe({
        next: () => {
          this.evaluacion.estado = nuevoEstado; // Actualizamos en el frontend también
        },
        error: err => console.error('Error actualizando estado:', err)
      });
  }


}
