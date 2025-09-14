import { Component, ChangeDetectorRef } from '@angular/core';
import { RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { CommonModule } from '@angular/common';

@Component({
  standalone: true,
  selector: 'app-history',
  imports: [RouterModule, FormsModule, CommonModule],
  templateUrl: './history.component.html',
  styleUrl: './history.component.css'
})
export class HistoryComponent {
  results: any[] = [];
  grupos: string[] = [];
  cargando = true;
  mostrarReporte = false;
  error = '';
  searchTerm = '';
  filteredResults: any[] = [];
  selectedGroup = '';
  calificaciones: any = null;
  printBlock = true;

  constructor(private http: HttpClient,
    private cdr: ChangeDetectorRef
  ) { }

  ngOnInit(): void {
    this.obtenerResults();
  }

  obtenerResults() {
    this.http.get<any[]>('http://localhost:3000/results2',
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


  generarReporte() {
    if (!this.filteredResults || this.filteredResults.length === 0) {
      alert("No hay resultados filtrados");
      return;
    }

    // 👇 obtener el título de la evaluación desde el primer resultado
    const titulo = this.filteredResults[0].titulo;
    const grupo = this.selectedGroup;

    this.http.get<any[]>(`http://localhost:3000/calificar2/${titulo}/${grupo}`,
      { headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } }
    ).subscribe({
      next: (data) => {
        this.calificaciones = data;
        this.mostrarReporte = true;
        this.printBlock = false;

        this.cdr.detectChanges();

        setTimeout(() => {
          const tabla = document.getElementById("reporteTabla");
          if (tabla) {
            window.print();
            this.mostrarReporte = false;
            this.printBlock = true;
          }
        }, 500);
      },
      error: (err) => {
        console.error("Error generando reporte:", err);
      }
    });
  }

}