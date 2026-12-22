'use client';
// @ts-ignore module JS sans types
import Dashboard from '@/components/admin/Dashboard';

// Noms lisibles pour les identifiants de la démo (données fictives)
const DEMO_PROJECTS = [
  { id: 'maif', title: 'MAIF, application recours' }, { id: 'cabin', title: 'Cabin' }, { id: 'sncf', title: 'SNCF' },
  { id: 'crewline', title: 'Crewline' }, { id: 'recours', title: 'Recours (ancienne page)' },
];

export default function DemoDashboard() {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const D = Dashboard as any;
  return (
    <>
    {/* mêmes polices que le back-office */}
    {/* @ts-ignore precedence : hoisting React 19 */}
    <link rel="stylesheet" href={"https://fonts.googleapis.com/css2?family=Syne:wght@700;800&family=DM+Mono:wght@400;500&family=Instrument+Sans:ital,wght@0,400..700;1,400..700&display=swap"} precedence="default" />
    <div className="aly"><div className="ama"><D demo projects={DEMO_PROJECTS} /></div></div>
    </>
  );
}
