import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ShortQuestionComponent } from './short-question.component';

describe('ShortQuestionComponent', () => {
  let component: ShortQuestionComponent;
  let fixture: ComponentFixture<ShortQuestionComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ShortQuestionComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ShortQuestionComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
