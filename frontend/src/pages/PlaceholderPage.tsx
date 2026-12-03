import { useNavigate, useParams } from 'react-router-dom';
import { AppShell } from '../components/AppShell';
import { Button } from '../components/Button';

interface PlaceholderPageProps {
  title: string;
  description: string;
}

export function PlaceholderPage({ title, description }: PlaceholderPageProps) {
  const navigate = useNavigate();
  const { id } = useParams();

  return (
    <AppShell title={title}>
      <div
        style={{
          backgroundColor: 'var(--kp-bg-surface)',
          border: '1px solid var(--kp-border-default)',
          borderRadius: 'var(--kp-radius-lg)',
          boxShadow: 'var(--kp-shadow-card)',
          padding: 28,
        }}
      >
        <h2
          style={{
            fontSize: 20,
            fontWeight: 600,
            lineHeight: '28px',
            marginBottom: 8,
          }}
        >
          {title}
          {id ? ` — ${id}` : ''}
        </h2>
        <p
          style={{
            color: 'var(--kp-text-secondary)',
            marginBottom: 20,
            maxWidth: 560,
          }}
        >
          {description}
        </p>
        <Button variant="secondary" onClick={() => navigate('/dasbor')}>
          Kembali ke Dasbor
        </Button>
      </div>
    </AppShell>
  );
}
