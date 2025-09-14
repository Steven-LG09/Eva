import { Component, OnInit } from '@angular/core';
import { RouterModule, ActivatedRoute, Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { SafeUrlPipe } from '../../pipes/safe-url.pipe';

@Component({
  standalone: true,
  selector: 'app-info-result',
  imports: [RouterModule, CommonModule, SafeUrlPipe],
  templateUrl: './info-result.component.html',
  styleUrl: './info-result.component.css'
})
export class InfoResultComponent implements OnInit {
  nombre!: string;
  result: any;
  cargando = true;
  error: string | null = null;
  respuestas: any[] = [];
  pregunta: any = {};
  calificaciones: any = null;
  buttonDetails: boolean = false;
  tiempoDemoradoSegundos: number = 0;
  tiempoDemorado: string = '';

  constructor(
    private http: HttpClient,
    private route: ActivatedRoute,
    private router: Router
  ) { }

  ngOnInit(): void {
    this.nombre = this.route.snapshot.paramMap.get('nombre') || '';
    this.obtenerResult();

  }

  obtenerResult() {
    this.http.get<any>(`http://localhost:3000/result/${this.nombre}`,
      { headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } }
    )
      .subscribe({
        next: (data) => {
          this.result = data;
          this.cargando = false;

          this.obtenerGrades();

        },
        error: () => {
          this.error = 'Error al cargar el resultado';
          this.cargando = false;
        }
      });
  }


  getInputIndex(partes: any[], j: number): number {
    // Devuelve cuántos 'input' han aparecido antes del índice j
    return partes.slice(0, j).filter(p => p.tipo === 'input').length;
  }

  obtenerGrades() {
    const titulo = this.result.titulo;

    this.http.get(`http://localhost:3000/calificar/${titulo}/${this.nombre}`,
      { headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } }
    )
      .subscribe({
        next: (resultados) => {
          this.calificaciones = resultados;

          this.tiempoDemoradoSegundos = this.calificaciones.tiempoDemorado;
          this.tiempoDemorado = this.segundosAMinutos(this.tiempoDemoradoSegundos);

        },
        error: (err) => {
          console.error("Error al obtener calificaciones:", err);
        }
      });
  }

  segundosAMinutos(segundos: number): string {
    const m = Math.floor(segundos / 60);
    const s = segundos % 60;
    const mm = m < 10 ? '0' + m : m;
    const ss = s < 10 ? '0' + s : s;
    return `${mm}:${ss}`;
  }


  viewDetails() {
    this.buttonDetails = !this.buttonDetails;
  }

  finalizar() {
    if (confirm(`¿Seguro que deseas finalizar la calificación?`)) {
      const nuevoEstado = 'Calificada';

      this.http.put(`http://localhost:3000/result/${this.nombre}/estado`, { estado: nuevoEstado },
        { headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } }
      )
        .subscribe({
          next: () => {
            alert("Evaluación calificada con éxito");
            this.router.navigate(['/results']);
          },
          error: err => console.error('Error actualizando estado:', err)
        });
    }
  }

}
