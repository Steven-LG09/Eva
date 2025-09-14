import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ActiveEvasComponent } from './active-evas.component';

describe('ActiveEvasComponent', () => {
  let component: ActiveEvasComponent;
  let fixture: ComponentFixture<ActiveEvasComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ActiveEvasComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ActiveEvasComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
