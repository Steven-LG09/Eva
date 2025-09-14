import { Component, OnInit } from '@angular/core';
import { RouterModule } from '@angular/router';
import { CommonModule } from '@angular/common';
import { HttpClient, HttpClientModule } from '@angular/common/http';

@Component({
  standalone: true,
  selector: 'app-main',
  imports: [RouterModule, CommonModule, HttpClientModule],
  templateUrl: './main.component.html',
  styleUrl: './main.component.css'
})
export class MainComponent implements OnInit {
  evaluations: any[] = [];
  cargando = true;
  error = '';

  constructor(private http: HttpClient) { }

  ngOnInit(): void {
    this.obtenerEvaluations();
  }

  obtenerEvaluations() {

    this.http.get<any[]>('http://localhost:3000/evaluations',
      { headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } }
    )
      .subscribe({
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

}
