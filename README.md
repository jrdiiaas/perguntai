# PerguntAI

Projeto exemplo: buscador de PDFs com frontend React (estilo Google) e backend Express. A busca pode usar a IA Gemini via chave de API do Google.

Estrutura:
- /server: API Node/Express para upload, extração e busca
- /client: React + Vite UI

Como usar

1. Criar chave de API (AI Studio)

 - Acesse https://aistudio.google.com/app/u/1/api-keys
 - Faça login com sua conta Google
 - Clique em "Create API Key" ou "Criar chave" (o botão pode variar)
 - Copie o valor da chave gerada (uma string longa). Essa é a sua `GOOGLE_API_KEY`.

2. Configurar variável de ambiente no servidor

 - Na pasta `/server` crie um arquivo `.env` com:

```
GOOGLE_API_KEY=SUACHAVEAQUI
```

 - Alternativamente você pode exportar temporariamente no terminal antes de rodar o servidor:

```bash
export GOOGLE_API_KEY=SUACHAVEAQUI
node index.js
```

3. Instalar dependências e rodar

 No terminal, para o servidor:

```bash
cd server
npm install
npm run dev
```

 No terminal, para o cliente:

```bash
cd client
npm install
npm run dev
```

O cliente por padrão roda em http://localhost:3000 e o servidor em http://localhost:5173.

4. Fluxo

 - Acesse http://localhost:3000 no navegador
 - Use "Enviar PDFs" para subir arquivos PDF (eles serão indexados em memória)
 - Faça perguntas na caixa central. Se `GOOGLE_API_KEY` estiver configurada, o servidor usará a API da Gemini para gerar respostas baseadas nos trechos relevantes.

Configuração da chave no AI Studio (passo-a-passo resumido)

1. Abra https://aistudio.google.com/app/u/1/api-keys
2. Clique em "Create API Key" (ou equivalente). Um modal aparecerá com a chave gerada.
3. Copie a chave. NÃO compartilhe publicamente.
4. Cole no `.env` do servidor como mostrado acima.


Notas de segurança e limites

Problema conhecido: "bad XRef entry"

- Alguns PDFs podem falhar ao serem processados por `pdf-parse` (erro: "bad XRef entry"). Nesses casos o servidor marcará o arquivo como `failed` durante o upload e continuará rodando.
- Soluções recomendadas:
	- Instalar `poppler-utils` (inclui `pdftotext`) no ambiente e adaptar o servidor para usar `pdftotext` como fallback. Exemplo (Ubuntu/Debian):

```bash
sudo apt update && sudo apt install -y poppler-utils
```

	- Converter os PDFs localmente com `pdftotext` e enviar o texto em vez do PDF.
	- Em produção, usar serviços de extração de PDFs mais robustos (OCR para PDFs com imagens).

Este projeto já trata arquivos falhos: a rota `/api/upload` retorna `saved` e `failed` para que você veja quais arquivos precisaram de atenção.


- Este projeto é um POC: a indexação é em memória e não persistente.
- Em produção, não exponha chaves no código nem em clientes; utilize um segredo seguro (Secret Manager) e políticas de acesso.
- A integração com Gemini usa a API `https://api.generativeai.googleapis.com/` (o endpoint e parâmetros podem mudar). Verifique a documentação oficial para atualizações.

Desenvolvimento e próximos passos sugeridos

- Persistir índices (ex.: SQLite, Pinecone, Milvus ou FAISS).
- Melhorar chunking e embedding (usar embeddings para busca vetorial).
- Paginação e controle de custos ao chamar a API da Gemini.

Se quiser, eu posso:

- executar rapidamente uma checagem local (node/npm) para validar a aplicação;
- implementar embeddings + busca vetorial básica;
- adicionar autenticação e persistência.
# perguntai