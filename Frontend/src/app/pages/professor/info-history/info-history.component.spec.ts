import { ComponentFixture, TestBed } from '@angular/core/testing';

import { InfoHistoryComponent } from './info-history.component';

describe('InfoHistoryComponent', () => {
  let component: InfoHistoryComponent;
  let fixture: ComponentFixture<InfoHistoryComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [InfoHistoryComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(InfoHistoryComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
