import { Component } from '@angular/core';
import { FormBuilder, FormGroup, FormArray, Validators, ReactiveFormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { PreguntaSeleccionMultiple } from '../../create/create.component';

@Component({
  standalone: true,
  selector: 'app-multiple-question',
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './multiple-question.component.html',
  styleUrl: './multiple-question.component.css'
})
export class MultipleQuestionComponent {
  multipleForm: FormGroup;
  opcionCorrectaIndex: number | null = null;

  constructor(private fb: FormBuilder) {
    this.multipleForm = this.fb.group({
      enunciado: ['', Validators.required],
      opciones: this.fb.array([
        this.fb.group({ texto: ['', Validators.required] }),
        this.fb.group({ texto: ['', Validators.required] })
      ])
    });
  }

  get opciones(): FormArray {
    return this.multipleForm.get('opciones') as FormArray;
  }

  agregarOpcion(): void {
    this.opciones.push(this.fb.group({ texto: ['', Validators.required] }));
  }

  eliminarOpcion(index: number): void {
    this.opciones.removeAt(index);
    if (this.opcionCorrectaIndex === index) {
      this.opcionCorrectaIndex = null;
    }
  }

  setCorrecta(index: number): void {
    this.opcionCorrectaIndex = index;
  }

  /** Método que el padre va a llamar con @ViewChild */
  obtenerPreguntaFinal(): PreguntaSeleccionMultiple {
    const datos = this.multipleForm.value;
    return {
      enunciado: datos.enunciado,
      opciones: datos.opciones, // [{texto: 'opción 1'}, {texto: 'opción 2'}, ...]
      correcta: this.opcionCorrectaIndex ?? -1 // -1 si no se marcó ninguna
    };
  }
}
