import { Injectable } from '@angular/core';
import { CanActivate, Router } from '@angular/router';

@Injectable({ providedIn: 'root' })
export class RoleGuard implements CanActivate {
    constructor(private router: Router) { }

    canActivate(): boolean {
        const role = localStorage.getItem('role');

        if (role === 'admin') {
            return true; // deja pasar a rutas de admin
        }

        this.router.navigate(['/']); // si no es admin, lo manda a estudiantes
        return false;
    }
}
