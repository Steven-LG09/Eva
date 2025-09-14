import { ComponentFixture, TestBed } from '@angular/core/testing';

import { InfoEvaComponent } from './info-eva.component';

describe('InfoEvaComponent', () => {
  let component: InfoEvaComponent;
  let fixture: ComponentFixture<InfoEvaComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [InfoEvaComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(InfoEvaComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
