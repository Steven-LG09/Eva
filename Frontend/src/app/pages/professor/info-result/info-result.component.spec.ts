import { ComponentFixture, TestBed } from '@angular/core/testing';

import { InfoResultComponent } from './info-result.component';

describe('InfoResultComponent', () => {
  let component: InfoResultComponent;
  let fixture: ComponentFixture<InfoResultComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [InfoResultComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(InfoResultComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
