import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterModule } from '@angular/router';
import { HttpClient, HttpClientModule } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import * as DOMPurify from 'dompurify';

@Component({
  selector: 'app-login',
  imports: [CommonModule, HttpClientModule, RouterModule, FormsModule],
  templateUrl: './login.component.html',
  styleUrl: './login.component.css'
})
export class LoginComponent {
  //numUsers: number = 0;
  loading = false;

  constructor(private http: HttpClient, private router: Router) { }

  onLogin(email: string, password: string) {
    this.loading = true;

    // Sanear antes de enviar al backend
    const cleanEmail = DOMPurify.default
      ? DOMPurify.default.sanitize(email)
      : (DOMPurify as any).sanitize(email);

    const cleanPassword = DOMPurify.default
      ? DOMPurify.default.sanitize(password)
      : (DOMPurify as any).sanitize(password);

    this.http.post('http://localhost:3000/login', {
      email: cleanEmail,
      password: cleanPassword
    })
      .subscribe({
        next: (res: any) => {
          localStorage.setItem('token', res.token);
          localStorage.setItem('role', res.user.role);

          this.loading = false;

          if (res.user.role === 'admin') {
            this.router.navigate(['/main']);
          } else {
            this.router.navigate(['/activeEva']);
          }
        },
        error: () => {
          this.loading = false;
          alert('Credenciales inválidas');
        }
      });
  }
}

/*
  createUsers() {
    if (!this.numUsers || this.numUsers <= 0) {
      alert('Ingrese un número válido');
      return;
    }

    this.loading = true;

    this.http.post('http://localhost:3000/create-users', { numUsers: this.numUsers })
      .subscribe({
        next: (res) => {
          console.log('Usuarios creados:', res);
          alert('Usuarios creados correctamente');
          this.loading = false;
        },
        error: (err) => {
          console.error(err);
          this.loading = false;
        }
      });
  }*/
