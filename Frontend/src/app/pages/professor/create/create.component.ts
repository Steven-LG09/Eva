import { Component, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MultipleQuestionComponent } from '../type-questions/multiple-question/multiple-question.component';
import { ShortQuestionComponent } from '../type-questions/short-question/short-question.component';
import { DragAndDropComponent } from '../type-questions/drag-and-drop/drag-and-drop.component';
import { FillBlanksComponent } from '../type-questions/fill-blanks/fill-blanks.component';
import { MatchingComponent } from '../type-questions/matching/matching.component';
import { InteractiveComponent } from '../type-questions/interactive/interactive.component';
import { AudioVideoComponent } from '../type-questions/audio-video/audio-video.component';
import { CanvaComponent } from '../type-questions/canva/canva.component';
import { SafeUrlPipe } from '../../pipes/safe-url.pipe';
import { CdkDragDrop, moveItemInArray, DragDropModule } from '@angular/cdk/drag-drop';
import { HttpClient, HttpClientModule } from '@angular/common/http';
import { RouterModule } from '@angular/router';


/* ===== Tipos de pregunta ===== */
export type TipoPregunta =
  | 'seleccion-multiple'
  | 'respuesta-corta'
  | 'arrastrar-y-soltar'
  | 'completar-espacios'
  | 'emparejamiento'
  | 'imagen_interactiva'
  | 'audio-video'
  | 'canva';

/* ===== Interfaces específicas ===== */
export interface PreguntaSeleccionMultiple {
  enunciado: string;
  opciones: { texto: string }[];
  correcta: number;
}

export interface PreguntaRespuestaCorta {
  enunciado: string;
}

export interface PreguntaArrastrarSoltar {
  enunciado: string;
  categorias: { texto: string }[];
  items: { texto: string; categoriaCorrecta: string }[];
}

export interface PreguntaCompletarEspacios {
  enunciado: string;
  textoOriginal: string; // Texto con espacios en blanco
  respuestas: string[];
}

export interface PreguntaEmparejamiento {
  enunciado: string;
  pares: { izquierda: string; derecha: string }[];
}

export interface PreguntaImagenInteractiva {
  enunciado: string;
  imagenFile: string;
  imagenFileReal?: File; // archivo real a subir
  zonas: { x: number; y: number; width: number; height: number; nombre: string }[];
}

export interface PreguntaAudioVideo {
  enunciado: string;
  url: string;
}

export interface PreguntaCanva {
  enunciado: string;
}

/* ===== Interfaz principal ===== */
export interface Pregunta {
  tipo: TipoPregunta;
  contenido:
  | PreguntaSeleccionMultiple
  | PreguntaRespuestaCorta
  | PreguntaArrastrarSoltar
  | PreguntaCompletarEspacios
  | PreguntaEmparejamiento
  | PreguntaImagenInteractiva
  | PreguntaAudioVideo
  | PreguntaCanva;
  editando?: boolean;
}

@Component({
  selector: 'app-create',
  standalone: true,
  imports: [CommonModule, DragDropModule, RouterModule, HttpClientModule, SafeUrlPipe, FormsModule, MultipleQuestionComponent, CanvaComponent, AudioVideoComponent, InteractiveComponent, MatchingComponent, FillBlanksComponent, ShortQuestionComponent, DragAndDropComponent],
  templateUrl: './create.component.html',
  styleUrls: ['./create.component.css']
})

export class CreateComponent {
  buttonCreate = true;
  loading = false;

  tipoSeleccionado: TipoPregunta | '' = '';
  preguntas: Pregunta[] = [];

  @ViewChild(MultipleQuestionComponent)
  multipleQuestionComp!: MultipleQuestionComponent;

  @ViewChild(ShortQuestionComponent)
  shortQuestionComp!: ShortQuestionComponent;

  @ViewChild(DragAndDropComponent)
  dradAndDropComp!: DragAndDropComponent;

  @ViewChild(FillBlanksComponent)
  fillsBlanksComp!: FillBlanksComponent;

  @ViewChild(MatchingComponent)
  matchingComp!: MatchingComponent;

  @ViewChild(AudioVideoComponent)
  audioVideoComp!: AudioVideoComponent;

  @ViewChild(InteractiveComponent)
  interactiveComp!: InteractiveComponent;

  @ViewChild(CanvaComponent)
  canvaComp!: CanvaComponent;

  agregarPregunta() {
    if (!this.tipoSeleccionado) {
      alert('Selecciona un tipo de pregunta primero');
      return;
    }

    let contenido: any;

    switch (this.tipoSeleccionado) {
      case 'seleccion-multiple':
        contenido = this.multipleQuestionComp.obtenerPreguntaFinal();

        if (!contenido.enunciado || !contenido.enunciado.trim()) {
          alert('Debes escribir el enunciado');
          return;
        }

        if (contenido.correcta === -1) {
          alert('Debes seleccionar una respuesta correcta');
          return;
        }

        // Validar opciones
        if (
          !contenido.opciones?.length ||
          contenido.opciones.some((c: any) => !c.texto || !c.texto.trim())
        ) {
          alert('Debes escribir todas las opciones');
          return;
        }
        break;

      case 'respuesta-corta':
        contenido = this.shortQuestionComp.obtenerPreguntaFinal();

        if (!contenido.enunciado || !contenido.enunciado.trim()) {
          alert('Debes escribir el enunciado');
          return;
        }
        break;

      case 'arrastrar-y-soltar':
        contenido = this.dradAndDropComp.obtenerPreguntaFinal();

        if (!contenido.enunciado || !contenido.enunciado.trim()) {
          alert('Debes escribir el enunciado');
          return;
        }

        // Validar categorías
        if (
          !contenido.categorias?.length ||
          contenido.categorias.some((c: any) => !c.texto.trim())
        ) {
          alert('Debes escribir todas las categorías');
          return;
        }

        // Validar ítems
        if (
          !contenido.items?.length ||
          contenido.items.some((i: any) => !i.texto.trim())
        ) {
          alert('Debes escribir todos los ítems');
          return;
        }
        break;

      case 'completar-espacios':
        contenido = this.fillsBlanksComp.obtenerPreguntaFinal();

        if (!contenido.enunciado || !contenido.enunciado.trim()) {
          alert('Debes escribir el enunciado');
          return;
        }
        if (!contenido.textoOriginal || !contenido.textoOriginal.trim()) {
          alert('Debes escribir el texto');
          return;
        }
        break;

      case 'emparejamiento':
        contenido = this.matchingComp.obtenerPreguntaFinal();

        // Validar enunciado vacío
        if (!contenido.enunciado || !contenido.enunciado.trim()) {
          alert('Debes escribir el enunciado');
          return;
        }

        // Validar pares vacíos
        const parInvalido = contenido.pares.some(
          (par: any) => !par.izquierda.trim() || !par.derecha.trim()
        );

        if (parInvalido) {
          alert('Todos los pares deben estar completos');
          return;
        }

        break;

      case 'imagen_interactiva':
        contenido = this.interactiveComp.obtenerPreguntaFinal();

        if (!contenido.enunciado || !contenido.enunciado.trim()) {
          alert('Debes escribir el enunciado');
          return;
        }
        // Validar que todas las zonas tengan nombre
        if (!contenido.zonas || contenido.zonas.some((z: any) => !z.nombre || !z.nombre.trim())) {
          alert('Todas las zonas deben tener un nombre');
          return;
        }
        break;

      case 'audio-video':
        contenido = this.audioVideoComp.obtenerPreguntaFinal();

        if (!contenido.enunciado || !contenido.enunciado.trim()) {
          alert('Debes escribir el enunciado');
          return;
        }

        if (!contenido.url || !contenido.url.trim()) {
          alert('Debes colocar la Url');
          return;
        }
        break;

      case 'canva':
        contenido = this.canvaComp.obtenerPreguntaFinal();

        if (!contenido.enunciado || !contenido.enunciado.trim()) {
          alert('Debes escribir el enunciado');
          return;
        }
        break;

      default:
        contenido = { enunciado: '', opciones: [] };
        break;
    }

    this.preguntas.push({
      tipo: this.tipoSeleccionado,
      contenido
    });

    // Limpia selección y formulario
    this.tipoSeleccionado = '';

  }

  eliminarPregunta(index: number) {
    this.preguntas.splice(index, 1);
  }

  drop(event: CdkDragDrop<string[]>) {
    moveItemInArray(this.preguntas, event.previousIndex, event.currentIndex);
  }

  constructor(private http: HttpClient) { }

  async crearEvaluacion(evaName: string, evaTime: string) {
    this.buttonCreate = false;
    this.loading = true;
    const evaTimeNum = Number(evaTime);

    if (this.preguntas.length === 0) {
      alert('No hay preguntas para guardar');
      this.loading = false;
      this.buttonCreate = true;
      return;
    }

    if (!evaName.trim()) {
      alert("Escriba el nombre de la Evaluación");
      this.loading = false;
      this.buttonCreate = true;
      return;
    }

    if (!evaTime.trim()) {
      alert("Escriba la duración de la Evaluación");
      this.loading = false;
      this.buttonCreate = true;
      return;
    }

    // Procesar preguntas con imágenes
    const preguntasProcesadas = await Promise.all(
      this.preguntas.map(async (pregunta) => {

        if (pregunta.tipo === "imagen_interactiva") {
          const contenido = pregunta.contenido as PreguntaImagenInteractiva;

          if (contenido.imagenFileReal instanceof File) {

            const img = contenido.imagenFileReal;
            const formData = new FormData();
            formData.append("file", img);

            const res: any = await this.http
              .post("http://localhost:3000/upload", formData,
                { headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } }
              )
              .toPromise();

            return {
              ...pregunta,
              contenido: {
                ...contenido,
                imagenFile: res.url, // URL final de ImageKit
                imagenFileReal: null,
              },
            };
          }
        }

        return pregunta; // si no aplica
      })
    );



    const evaluacion = {
      titulo: evaName,
      time: evaTimeNum,
      fecha: new Date(),
      estado: "Desactivada",
      preguntas: preguntasProcesadas
    };

    this.http.post('http://localhost:3000/createEva', evaluacion,
      { headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } }
    )
      .subscribe({
        next: () => {
          alert('Evaluación guardada con éxito 🚀');
          this.preguntas = [];
          this.loading = false;
          this.buttonCreate = true;
        },
        error: (err) => {
          this.loading = false;
          this.buttonCreate = true;
          console.error('Error al guardar:', err);
        }
      });
  }

}

