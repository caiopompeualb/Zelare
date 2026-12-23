import Link from 'next/link';
export default function NotFound() { return <main className="mx-auto grid min-h-[70dvh] max-w-lg content-center gap-4 p-6"><h1 className="h1">Não encontramos esta página</h1><p>O endereço pode estar errado, ou você não tem acesso a este conteúdo.</p><Link className="btn justify-self-start" href="/app">Voltar ao início</Link></main>; }
