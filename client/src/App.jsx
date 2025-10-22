import React, { useState, useRef } from "react";
import axios from "axios";

export default function App() {
    const [query, setQuery] = useState("");
    const [messages, setMessages] = useState([]);
    const [docs, setDocs] = useState([]);
    const fileRef = useRef();

    async function uploadFiles() {
        const files = fileRef.current.files;
        if (!files || files.length === 0) return alert("Selecione PDFs");
        const fd = new FormData();
        for (const f of files) fd.append("pdfs", f);
        await axios.post("http://localhost:5173/api/upload", fd);
        alert("Upload concluído");
        const r = await axios.get("http://localhost:5173/api/docs");
        setDocs(r.data.docs || []);
    }

    async function handleSearch(e) {
        e.preventDefault();
        if (!query) return;
        const userMsg = { role: "user", text: query };
        setMessages((m) => [...m, userMsg]);
        setQuery("");

        try {
            const r = await axios.post("http://localhost:5173/api/search", {
                q: userMsg.text,
            });
            const { ok, results = [], aiAnswer, error } = r.data || {};

            if (!ok) {
                setMessages((prev) => [
                    ...prev,
                    {
                        role: "assistant",
                        text: `Erro no servidor: ${
                            error || "resposta inválida"
                        }`,
                    },
                ]);
                return;
            }

            if (aiAnswer) {
                setMessages((prev) => [
                    ...prev,
                    { role: "assistant", text: aiAnswer },
                ]);
                return;
            }

            if (!results || results.length === 0) {
                setMessages((prev) => [
                    ...prev,
                    {
                        role: "assistant",
                        text: "Nenhuma informação encontrada nos PDFs. Faça upload de PDFs ou tente outra pergunta.",
                    },
                ]);
                return;
            }

            // results exist but no AI answer: show relevant chunks
            setMessages((prev) => [
                ...prev,
                { role: "system", text: "Trechos relevantes:" },
                ...results.map((res) => ({
                    role: "chunk",
                    text: `(${res.filename}) ${res.text}`,
                })),
            ]);
        } catch (err) {
            console.error(err);
            setMessages((m) => [
                ...m,
                {
                    role: "assistant",
                    text: "Erro durante a busca. Verifique se o servidor está rodando (porta 5173) e se os PDFs foram enviados.",
                },
            ]);
        }
    }

    return (
        <div className="page">
            <div className="search-box">
                <h1 className="logo">PerguntAI</h1>
                <form onSubmit={handleSearch} className="search-form">
                    <input
                        className="search-input"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        placeholder="Pergunte algo baseado nos PDFs..."
                    />
                    <button className="search-button" type="submit">
                        Pesquisar
                    </button>
                </form>

                <div className="uploader">
                    <input
                        type="file"
                        ref={fileRef}
                        accept="application/pdf"
                        multiple
                    />
                    <button onClick={uploadFiles}>Enviar PDFs</button>
                </div>

                <div className="chat">
                    {messages.map((m, idx) => (
                        <div key={idx} className={`msg ${m.role}`}>
                            <div className="msg-role">{m.role}</div>
                            <div className="msg-text">{m.text}</div>
                        </div>
                    ))}
                </div>

                <div className="docs-list">
                    <strong>Documentos:</strong>
                    <ul>
                        {docs.map((d) => (
                            <li key={d}>{d}</li>
                        ))}
                    </ul>
                </div>
            </div>
        </div>
    );
}
