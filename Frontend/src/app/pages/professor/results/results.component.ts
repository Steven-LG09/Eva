import { Component, OnInit } from '@angular/core';
import { RouterModule } from '@angular/router';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';

@Component({
  standalone: true,
  selector: 'app-results',
  imports: [RouterModule, CommonModule, FormsModule],
  templateUrl: './results.component.html',
  styleUrl: './results.component.css'
})
export class ResultsComponent implements OnInit {
  results: any[] = [];
  grupos: string[] = [];
  cargando = true;
  error = '';
  searchTerm = '';
  filteredResults: any[] = [];
  selectedGroup = '';

  constructor(private http: HttpClient) { }

  ngOnInit(): void {
    this.obtenerResults();
  }

  obtenerResults() {
    this.http.get<any[]>('http://localhost:3000/results',
      { headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } }
    ).subscribe({
      next: (data) => {
        this.results = data;
        // extraer grupos únicos
        this.grupos = [...new Set(data.map(item => item.grupo))].sort((a, b) =>
          a.localeCompare(b)
        );

        if (this.grupos.length > 0) {
          // seleccionar el primer grupo automáticamente
          this.selectedGroup = this.grupos[0];
          this.filtrarPorGrupo();
        }

        this.cargando = false;
      },
      error: (err) => {
        console.error('Error al obtener los resultados:', err);
        this.error = 'No se encontraron evaluaciones.';
        this.cargando = false;
      }
    });
  }

  // Función para quitar tildes y pasar a minúsculas
  normalizeText(text: string): string {
    return text
      .normalize("NFD") // descompone letras con tildes
      .replace(/[\u0300-\u036f]/g, "") // elimina diacríticos
      .toLowerCase();
  }

  filtrarPorGrupo() {
    const search = this.normalizeText(this.searchTerm);

    this.filteredResults = this.results
      .filter(r => r.grupo === this.selectedGroup)
      .filter(r => this.normalizeText(r.nombre).includes(search)) // <-- búsqueda sin tildes
      .sort((a, b) => a.nombre.localeCompare(b));
  }
}
