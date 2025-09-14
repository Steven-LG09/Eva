import { Component } from '@angular/core';
import { FormBuilder, FormGroup, FormArray, Validators, ReactiveFormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { PreguntaArrastrarSoltar } from '../../create/create.component';

@Component({
  selector: 'app-drag-and-drop',
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './drag-and-drop.component.html',
  styleUrl: './drag-and-drop.component.css'
})
export class DragAndDropComponent {
  dragForm: FormGroup;

  constructor(private fb: FormBuilder) {
    this.dragForm = this.fb.group({
      enunciado: ['', Validators.required],
      categorias: this.fb.array([
        this.fb.group({ nombre: ['', Validators.required] }),
        this.fb.group({ nombre: ['', Validators.required] })
      ]),
      items: this.fb.array([
        this.fb.group({ texto: ['', Validators.required], categoriaCorrecta: [0, Validators.required] })
      ])
    });
  }

  get categorias(): FormArray {
    return this.dragForm.get('categorias') as FormArray;
  }

  get items(): FormArray {
    return this.dragForm.get('items') as FormArray;
  }

  agregarCategoria(): void {
    this.categorias.push(this.fb.group({ nombre: ['', Validators.required] }));
  }

  eliminarCategoria(index: number): void {
    this.categorias.removeAt(index);
    // Opcional: también deberías actualizar los items que tenían esa categoría
  }

  agregarItem(): void {
    this.items.push(this.fb.group({
      texto: ['', Validators.required],
      categoriaCorrecta: [0, Validators.required]
    }));
  }

  eliminarItem(index: number): void {
    this.items.removeAt(index);
  }

  obtenerPreguntaFinal(): PreguntaArrastrarSoltar {
    const datos = this.dragForm.value;
    return {
      enunciado: datos.enunciado,
      categorias: datos.categorias.map((c: any) => ({ texto: c.nombre })),
      items: datos.items.map((i: any) => ({
        texto: i.texto,
        categoriaCorrecta: datos.categorias[i.categoriaCorrecta].nombre
      }))
    };
  }

}
