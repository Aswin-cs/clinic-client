'use client';

import { Suspense, use } from 'react';
import BillingWorkspace from '@/components/BillingWorkspace';

function DirectBillContent({ params }) {
  const resolved = use(params);
  const appointmentId = resolved?.id || '';
  return <BillingWorkspace initialAppointmentId={appointmentId} />;
}

export default function DirectBillPage({ params }) {
  return (
    <Suspense
      fallback={
        <div style={{ padding: 24, textAlign: 'center', color: '#4f6361' }}>
          Loading patient bill...
        </div>
      }
    >
      <DirectBillContent params={params} />
    </Suspense>
  );
}
