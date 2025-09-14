import { Component } from '@angular/core';
import { FormBuilder, FormGroup, FormArray, Validators, ReactiveFormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { PreguntaRespuestaCorta } from '../../create/create.component';

@Component({
  standalone: true,
  selector: 'app-short-question',
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './short-question.component.html',
  styleUrl: './short-question.component.css'
})
export class ShortQuestionComponent {
  shortForm: FormGroup;

  constructor(private fb: FormBuilder) {
    this.shortForm = this.fb.group({
      enunciado: ['', Validators.required]
    });
  }


  obtenerPreguntaFinal(): PreguntaRespuestaCorta {
    const datos = this.shortForm.value;
    return {
      enunciado: datos.enunciado
    };
  }
}
