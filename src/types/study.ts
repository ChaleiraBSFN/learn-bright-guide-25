export interface StudyContent {
  objetivo: {
    titulo: string;
    conteudo: string;
  };
  resumo: {
    titulo: string;
    conteudo: string;
  };
  demonstracoes: {
    titulo: string;
    passos: Array<{
      numero: number;
      titulo: string;
      conceito: string;
      exemplo: string;
      dicaImportante?: string;
    }>;
  };
  quadroNegro?: {
    titulo: string;
    linhas: Array<{ titulo?: string; texto: string }>;
    conclusao?: string;
    esquema?: {
      tipo?: 'fluxo' | 'ciclo' | 'comparacao';
      nos: Array<{ rotulo: string; detalhe?: string }>;
    };
    /** Conta resolvida em passos curtos (matérias com cálculo). Sempre validada por sanitizeCalc. */
    conta?: {
      titulo?: string;
      enunciado?: string;
      passos: Array<{ frase?: string; conta: string; foco?: string }>;
      solucao?: { conta: string; frase?: string };
    };
    /** Modelo interativo escolhido de um catálogo fixo (src/lib/explorers.ts). */
    explorador?: { modelo: string; valores?: Record<string, number> };
  };
  exercicios: {
    titulo: string;
    lista: Array<{
      nivel: string;
      pergunta: string;
      resposta: string;
      explicacao: string;
    }>;
  };
  errosComuns: {
    titulo: string;
    lista: Array<{
      erro: string;
      comoEvitar: string;
    }>;
  };
  mapaVisual: {
    titulo: string;
    temaCentral: string;
    ramos: Array<{
      nome: string;
      icone: string;
      cor: string;
      subitens: string[];
    }>;
  };
  planoEstudo?: {
    titulo: string;
    blocos: Array<{
      numero: number;
      periodo: string;
      objetivo: string;
      tarefas: string[];
      evidencia: string;
    }>;
  };
  fontes: {
    titulo: string;
    consultas: string[];
    sites: Array<{
      nome: string;
      url?: string;
      termoBusca?: string;
      descricao: string;
    }>;
  };
  // Premium fields
  videosRecomendados?: {
    titulo: string;
    lista: Array<{
      titulo: string;
      canal: string;
      descricao: string;
      termoBusca: string;
    }>;
  };
  imagensIlustrativas?: {
    titulo: string;
    lista: Array<{
      descricao: string;
      imagemBase64?: string;
    }>;
  };
  analiseImagem?: {
    titulo: string;
    descricao: string;
    exerciciosIdentificados?: Array<{
      numero: number;
      enunciado: string;
      resolucao: string;
      explicacao: string;
    }>;
    conceitosExtraidos?: string[];
    observacoes?: string;
  };
}

export type StudyGoal = "understand" | "exam" | "review";

export interface StudyFormData {
  tema: string;
  nivel: string;
  prazo?: number;
  duvidas: string;
  isPremium?: boolean;
  imagemBase64?: string;
  /** Matéria escolhida no primeiro passo (chave de tradução, ex.: "math"). */
  materia?: string;
  /** Objetivo do estudo. */
  objetivo?: StudyGoal;
  /** Data da prova em ISO (YYYY-MM-DD), quando o objetivo é "exam". */
  dataProva?: string;
  /** Nota que o aluno quer tirar (0-10). */
  notaAlvo?: number;
  /** Resumo rápido em tópicos, sem jargão. */
  modoResumo?: boolean;
}


export interface StudyPlanFormData {
  tema: string;
  nivel: string;
  dias: number;
  duvidas: string;
}

export interface StudyPlanContent {
  planoEstudo: {
    titulo: string;
    blocos: Array<{
      numero: number;
      periodo: string;
      objetivo: string;
      tarefas: string[];
      evidencia: string;
    }>;
  };
}
