import { Component } from '@angular/core';
import { FormBuilder, FormGroup, FormArray, Validators, ReactiveFormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { PreguntaEmparejamiento } from '../../create/create.component';

@Component({
  standalone: true,
  selector: 'app-matching',
  imports: [CommonModule,ReactiveFormsModule],
  templateUrl: './matching.component.html',
  styleUrl: './matching.component.css'
})
export class MatchingComponent {
  matchForm: FormGroup;

  constructor(private fb: FormBuilder) {
    this.matchForm = this.fb.group({
      enunciado: ['', Validators.required],
      pares: this.fb.array([
        this.fb.group({ izquierda: ['', Validators.required], derecha: ['', Validators.required] })
      ]),
    });
  }

  get pares(): FormArray {
    return this.matchForm.get('pares') as FormArray;
  }

  agregarPar(): void {
    this.pares.push(this.fb.group({ izquierda: ['', Validators.required], derecha: ['', Validators.required] }));
  }

  eliminarPar(index: number): void {
    this.pares.removeAt(index);
  }

  obtenerPreguntaFinal(): PreguntaEmparejamiento {
    const datos = this.matchForm.value;
    return {
      enunciado: datos.enunciado,
      pares: datos.pares
    };
  }
}
