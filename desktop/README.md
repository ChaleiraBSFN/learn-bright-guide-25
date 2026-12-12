# Learn Buddy para PC (Windows)

Janela própria do Learn Buddy que abre https://studdybuddy.com.br (o conteúdo vem sempre do site, então toda atualização do site já aparece no app).

## Gerar o instalador

```powershell
cd desktop
npm install
npm run dist
```

O instalador sai em `desktop/release/LearnBuddy-Setup.exe`.

## Publicar

Crie uma versão (Release) no GitHub e anexe `LearnBuddy-Setup.exe`. O botão **App** do site, no Windows, baixa de
`https://github.com/ChaleiraBSFN/learn-bright-guide-25/releases/latest/download/LearnBuddy-Setup.exe`
(o link pode ser trocado em Admin → Pro → App para PC).

O instalador não é assinado digitalmente; o Windows pode mostrar o aviso do SmartScreen ("Mais informações" → "Executar assim mesmo") até que haja um certificado de assinatura de código.
