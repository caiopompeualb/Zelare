'use client';
export default function Err({ reset }: { reset: () => void }) { return <main className="mx-auto grid min-h-[70dvh] max-w-lg content-center gap-4 p-6"><h1 className="h1">Não foi possível carregar</h1><p>Suas informações salvas continuam guardadas. Verifique a conexão e tente de novo.</p><button className="btn justify-self-start" onClick={reset}>Tentar de novo</button></main>; }
