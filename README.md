# Company Knowledge Assistant

A JavaScript RAG chatbot starter for searching internal PDF and text documents. It uses LangChain JS for document loading, recursive chunking, retrieval and orchestration; Gemini for embeddings and answers; and Pinecone for vector storage.

## Requirements

- Node.js 20+
- A Google AI Studio API key
- A Pinecone API key and serverless index

## Setup

1. Copy `.env.example` to `.env` and add your keys.
2. Create a dense vector index for externally generated Gemini embeddings. The app uses the Pinecone Vectors API. A document schema index requires a different API. After installing packages, you can create a compatible index with `npm run create-index -- company-internal-docs`. This creates an AWS `us-east-1` serverless index with cosine similarity and the `EMBEDDING_DIMENSIONS` setting (768 by default). Set `PINECONE_INDEX` to the new name.
3. Install packages and start the app:

   ```sh
   npm install
   npm run dev
   ```

4. Open `http://localhost:3000`, then add PDF or TXT files and ask a question.

## RAG flow

1. **Load:** PDF pages use LangChain `PDFLoader`; text files are decoded as UTF-8.
2. **Split:** `RecursiveCharacterTextSplitter` creates 1,000-character chunks with 180-character overlap. Tune `CHUNK_SIZE` and `CHUNK_OVERLAP` in `.env`.
3. **Embed and index:** Gemini `gemini-embedding-001` produces 768-dimensional retrieval vectors. LangChain writes chunks and source metadata to the configured Pinecone index and namespace.
4. **Retrieve:** each question runs a Pinecone similarity search; the top matches with a relevance score of at least 0.25 are passed as context.
5. **Answer:** Gemini Flash answers only from the retrieved excerpts and includes inline source numbers. The UI shows the matching file, page when available, excerpt and match score.

## Configuration

See `.env.example` for model, namespace, chunking, retrieval count, upload size and port settings. The Pinecone index is expected to exist before the first request. Keep `.env` private. This starter does not include employee sign-in, role-based access, audit logs or document deletion; add those before exposing it to a company network.
