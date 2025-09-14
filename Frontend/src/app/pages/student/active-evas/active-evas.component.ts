import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { HttpClient, HttpClientModule } from '@angular/common/http';

@Component({
  standalone: true,
  selector: 'app-active-evas',
  imports: [CommonModule, HttpClientModule],
  templateUrl: './active-evas.component.html',
  styleUrl: './active-evas.component.css'
})
export class ActiveEvasComponent implements OnInit {
  evaluations: any[] = [];
  cargando = true;
  error = '';

  constructor(private http: HttpClient, private router: Router) { }

  ngOnInit(): void {
    this.obtenerEvaluations();
  }

  obtenerEvaluations() {

    this.http.get<any[]>('http://localhost:3000/evaStudent',
      { headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } }
    ).subscribe({
      next: (data) => {
        this.evaluations = data;
        this.cargando = false;
      },
      error: (err) => {
        console.error('Error al obtener las evaluaciones:', err);
        this.error = 'No se encontraron evaluaciones.';
        this.cargando = false;
      }
    });
  }

  empezarEvaluacion(titulo: string) {
    if (confirm(`¿Segur@ que deseas empezar la evaluación?`)) {
      this.http.post(
        `http://localhost:3000/evaluacion/${titulo}/iniciar`,
        {},
        { headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } }
      ).subscribe({
        next: (res) => {
          this.router.navigate(['/evaluation', titulo]);
        },
        error: (err) => {
          console.error("Error iniciando sesión de evaluación:", err);
        }
      });

    }
  }
}
