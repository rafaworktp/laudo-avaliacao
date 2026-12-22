/* Configuração da plataforma de engenharia (Laudos, Obras, Clientes, Imóveis, Documentos).
   Edite os campos abaixo e publique a pasta. Não coloque segredos aqui. */
window.LAUDO_CONFIG = {
  empresa: 'Avaliações Imobiliárias',
  engenheiro: 'Kathleen Alexandra Goulart',
  cidade: 'Três Pontas/MG',
  whatsapp: '',        // Ex.: 5535999999999 (DDI + DDD + número)
  apiUrl: '',          // Opcional: endpoint legado que recebe o JSON do cliente (POST)
  serverUrl: '',       // Opcional: URL pública do servidor Node, se usado no modo local

  /* Identificador do escritório/empresa (tenant). Hoje é single-tenant (Kathleen).
     No futuro, ao vender para outros escritórios, cada um usa o seu tenant. */
  tenant: 'kathleen',

  /* Marca (white-label): nome, subtítulo, logo e cores usados no painel, login e formulário.
     Podem ser sobrescritos em Configurações (salvos neste navegador). */
  marca: {
    nome: 'Kathleen Goulart',
    subtitulo: 'Engenharia de Avaliações',
    logo: 'logo.png',
    corPrimaria: '#141416',
    corDestaque: '#C6A15B',
    corFundo: '#F7F5F0'
  },

  /* Nuvem (Supabase) — chave pública, protegida por RLS no banco.
     Não coloque a chave service_role neste arquivo. */
  supabase: {
    url: 'https://vztgdmxjykipuzdovbld.supabase.co',
    anonKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InZ6dGdkbXhqeWtpcHV6ZG92YmxkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU2NTQ5MzEsImV4cCI6MjExMTIzMDkzMX0.VnQK7QimXrRKcpAvBxEFM569WcFK9MkQhyj2Obmytmo',
    adminEmail: 'kathleengoulart@hotmail.com'
  }
};
