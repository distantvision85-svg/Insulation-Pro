
import React from 'react';
import { LayoutParams, CalculationResult, Ordinate, DraftView, GlobalPipeSpecs, DraftingProcedure, LayoutValidation, AppSettings } from '../../types';

export interface LayoutModule {
  type: string;
  label: string;
  procedure: DraftingProcedure;
  calculate: (params: LayoutParams) => { 
    results: CalculationResult[]; 
    ordinates: Ordinate[];
    chords?: CalculationResult[];
    validation: LayoutValidation;
  };
  Inputs?: React.FC<{
    params: LayoutParams;
    setParams: (params: any) => void;
    pipeSpecs: GlobalPipeSpecs;
    onPipeSpecsChange: (specs: Partial<GlobalPipeSpecs>) => void;
    settings?: AppSettings;
  }>;
  Renderer: React.FC<{
    view: DraftView;
    params: LayoutParams;
    results: CalculationResult[];
    ordinates: Ordinate[];
  }>;
}
