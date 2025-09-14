import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

@Injectable({
  providedIn: 'root'
})
export class EvaluacionService {
  private apiUrl = 'http://localhost:3000/edit/evaluaciones'; 

  constructor(private http: HttpClient) {}

  actualizarPregunta(evaluacionId: string, preguntaIndex: number, pregunta: any): Observable<any> {
    return this.http.put(`${this.apiUrl}/${evaluacionId}/pregunta/${preguntaIndex}`, pregunta,
      { headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } }
    );
  }
}
