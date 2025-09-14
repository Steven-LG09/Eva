import { Component } from '@angular/core';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { PreguntaCompletarEspacios } from '../../create/create.component';

@Component({
  standalone: true,
  selector: 'app-fill-blanks',
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './fill-blanks.component.html',
  styleUrl: './fill-blanks.component.css'
})
export class FillBlanksComponent {
  form: FormGroup;
  vistaPrevia: { partes: string[], respuestas: string[] } | null = null;

  constructor(private fb: FormBuilder) {
    this.form = this.fb.group({
      enunciado: ['', Validators.required],
      textoCompleto: ['', Validators.required]
    });
  }

  generarVistaPrevia() {
    const texto = this.form.get('textoCompleto')?.value || '';

    // Capturar el texto entre corchetes
    const respuestas = [...texto.matchAll(/\[(.*?)\]/g)].map(m => m[1]);

    // Separar el texto en partes (para la vista previa con inputs si quieres)
    const partes = texto.split(/\[.*?\]/);

    this.vistaPrevia = { partes, respuestas };
  }

  obtenerPreguntaFinal(): PreguntaCompletarEspacios {
    const datos = this.form.value;
    return {
      enunciado: datos.enunciado,
      textoOriginal: datos.textoCompleto,
      respuestas: this.vistaPrevia?.respuestas || []
    };
  }
}
