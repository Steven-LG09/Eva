import { Routes } from '@angular/router';
import { LoginComponent } from './pages/login/login.component';
import { MainComponent } from './pages/professor/main/main.component';
import { ResultsComponent } from './pages/professor/results/results.component';
import { HistoryComponent } from './pages/professor/history/history.component';
import { CreateComponent } from './pages/professor/create/create.component';
import { InfoEvaComponent } from './pages/professor/info-eva/info-eva.component';
import { InfoResultComponent } from './pages/professor/info-result/info-result.component';
import { InfoHistoryComponent } from './pages/professor/info-history/info-history.component';
import { ActiveEvasComponent } from './pages/student/active-evas/active-evas.component';
import { EvaluationComponent } from './pages/student/evaluation/evaluation.component';
import { PreviewComponent } from './pages/professor/preview/preview.component';
import { RoleGuard } from './pages/services/auth-guard';

export const routes: Routes = [
    { path: '', component: LoginComponent },
    { path: 'main', component: MainComponent, canActivate: [RoleGuard] },
    { path: 'results', component: ResultsComponent, canActivate: [RoleGuard] },
    { path: 'history', component: HistoryComponent, canActivate: [RoleGuard] },
    { path: 'create', component: CreateComponent, canActivate: [RoleGuard] },
    { path: 'infoEva/:titulo', component: InfoEvaComponent, canActivate: [RoleGuard] },
    { path: 'infoRes/:nombre', component: InfoResultComponent, canActivate: [RoleGuard] },
    { path: 'infoHis/:nombre', component: InfoHistoryComponent, canActivate: [RoleGuard] },
    { path: 'preview/:titulo', component: PreviewComponent, canActivate: [RoleGuard] },
    { path: 'activeEva', component: ActiveEvasComponent },
    { path: 'evaluation/:titulo', component: EvaluationComponent },
];
