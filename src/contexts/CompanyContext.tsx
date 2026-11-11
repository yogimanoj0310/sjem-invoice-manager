import React from 'react';
import { useBilling } from './BillingContext';
import { Company } from '../types';

export interface CompanyWithLabel extends Company {
  shortLabel: string;
}

export interface CompanyContextType {
  activeCompanyId: string;
  activeCompany: CompanyWithLabel;
  availableCompanies: CompanyWithLabel[];
  switchCompany: (companyId: string) => void;
}

export const CompanyProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  return <>{children}</>;
};

export function useCompany(): CompanyContextType {
  const { activeCompanyId, activeCompany, availableCompanies, switchCompany } = useBilling();
  return {
    activeCompanyId,
    activeCompany: {
      ...activeCompany,
      shortLabel: activeCompany.shortName || activeCompany.id.toUpperCase(),
    },
    availableCompanies: availableCompanies.map((comp) => ({
      ...comp,
      shortLabel: comp.shortName || comp.id.toUpperCase(),
    })),
    switchCompany,
  };
}

