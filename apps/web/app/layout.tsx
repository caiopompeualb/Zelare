import type { Metadata } from 'next';
import { headers } from 'next/headers';
import './globals.css';
export const metadata: Metadata = { title: { default: 'Zelare. Inteligência que cuida.', template: '%s | Zelare' }, description: 'Coordenação do cuidado em casa e em instituições: rotina, medicamentos, sinais, passagem de plantão e família no mesmo lugar.' };
export default async function Root({ children }: { children: React.ReactNode }) {
  await headers(); // renderização por requisição, exigida pelo nonce da política de segurança
  return <html lang="pt-BR"><body>{children}</body></html>;
}
