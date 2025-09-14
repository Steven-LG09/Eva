import { Component } from '@angular/core';
import { FormBuilder, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { PreguntaAudioVideo } from '../../create/create.component';

@Component({
  standalone: true,
  selector: 'app-audio-video',
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './audio-video.component.html',
  styleUrl: './audio-video.component.css'
})
export class AudioVideoComponent {
  youtubeForm: FormGroup;
  sanitizedUrl: SafeResourceUrl | null = null;

  constructor(private fb: FormBuilder, private sanitizer: DomSanitizer) {
    this.youtubeForm = this.fb.group({
      enunciado: [''],
      url: ['']
    });

    // Detectar cambios en el link y actualizar vista previa
    this.youtubeForm.get('url')?.valueChanges.subscribe(url => {
      this.sanitizedUrl = this.getEmbedUrl(url);
    });
  }

  getEmbedUrl(url: string): SafeResourceUrl | null {
    if (!url) return null;
    const videoId = this.extractVideoId(url);
    return this.sanitizer.bypassSecurityTrustResourceUrl(
      `https://www.youtube.com/embed/${videoId}`
    );
  }

  // Extrae el ID del video desde el link normal de YouTube
  extractVideoId(url: string): string {
    const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=)([^#\&\?]*).*/;
    const match = url.match(regExp);
    return (match && match[2].length === 11) ? match[2] : url;
  }

  obtenerPreguntaFinal(): PreguntaAudioVideo {
    const datos = this.youtubeForm.value;
    return {
      enunciado: datos.enunciado,
      url: this.extractVideoId(datos.url)
    };
  }
}
