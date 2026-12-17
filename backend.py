from fastapi import FastAPI, UploadFile, File
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import chromadb
import ollama
from pypdf import PdfReader
from langchain_text_splitters import RecursiveCharacterTextSplitter
import os
import shutil
import uuid


app = FastAPI()


# =========================
# CORS
# =========================

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# =========================
# CHROMADB
# =========================

client = chromadb.PersistentClient(
    path="chroma_db"
)

collection = client.get_or_create_collection(
    name="software_engineering"
)


# =========================
# UPLOAD DIRECTORY
# =========================

UPLOAD_DIR = "pdfs"

os.makedirs(UPLOAD_DIR, exist_ok=True)


# =========================
# REQUEST FORMAT
# =========================

class ChatRequest(BaseModel):
    question: str


# =========================
# HOME
# =========================

@app.get("/")
def home():
    return {
        "message": "DocuMind backend is running!"
    }


# =========================
# PDF UPLOAD
# =========================

@app.post("/upload")
async def upload_pdf(file: UploadFile = File(...)):

    # Check file type
    if not file.filename.lower().endswith(".pdf"):
        return {
            "success": False,
            "message": "Only PDF files are allowed."
        }


    # Create unique filename
    unique_name = f"{uuid.uuid4()}_{file.filename}"

    pdf_path = os.path.join(
        UPLOAD_DIR,
        unique_name
    )


    # Save uploaded PDF
    with open(pdf_path, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)


    # Read PDF
    reader = PdfReader(pdf_path)


    all_chunks = []
    all_metadata = []


    # =========================
    # EXTRACT + CHUNK
    # =========================

    for page_number, page in enumerate(
        reader.pages,
        start=1
    ):

        text = page.extract_text()

        if not text:
            continue


        text_splitter = RecursiveCharacterTextSplitter(
            chunk_size=1000,
            chunk_overlap=200,
            separators=[
                "\n\n",
                "\n",
                ". ",
                " ",
                ""
            ]
        )


        chunks = text_splitter.split_text(text)


        for chunk in chunks:

            all_chunks.append(chunk)

            all_metadata.append({
                "source": file.filename,
                "page": page_number
            })


    # =========================
    # CREATE EMBEDDINGS
    # =========================

    response = ollama.embed(
        model="nomic-embed-text",
        input=all_chunks
    )

    embeddings = response["embeddings"]


    # =========================
    # STORE IN CHROMADB
    # =========================

    ids = [
        f"{uuid.uuid4()}"
        for _ in all_chunks
    ]


    collection.add(
        ids=ids,
        documents=all_chunks,
        embeddings=embeddings,
        metadatas=all_metadata
    )


    return {
        "success": True,
        "filename": file.filename,
        "pages": len(reader.pages),
        "chunks": len(all_chunks),
        "message": "PDF uploaded and indexed successfully!"
    }


# =========================
# CHAT
# =========================

@app.post("/chat")
def chat(request: ChatRequest):

    question = request.question


    # =========================
    # QUESTION EMBEDDING
    # =========================

    response = ollama.embed(
        model="nomic-embed-text",
        input=question
    )

    question_embedding = response["embeddings"][0]


    # =========================
    # SEARCH CHROMADB
    # =========================

    results = collection.query(
        query_embeddings=[question_embedding],
        n_results=3
    )


    relevant_chunks = results["documents"][0]

    metadata = results["metadatas"][0]


    # =========================
    # BUILD CONTEXT
    # =========================

    context = "\n\n".join(
        relevant_chunks
    )


    # =========================
    # PROMPT LLAMA
    # =========================

    prompt = f"""
You are a Software Engineering study assistant.

Answer the question using ONLY the provided context.

If the answer cannot be found in the context, say:

"I couldn't find that information in the provided document."

Context:

{context}

Question:

{question}

Answer:
"""


    response = ollama.chat(
        model="llama3.2",
        messages=[
            {
                "role": "user",
                "content": prompt
            }
        ]
    )


    answer = response["message"]["content"]


    # =========================
    # PREPARE SOURCES
    # =========================

    sources = []


    for item in metadata:

        source = {
            "document": item.get(
                "source",
                "Unknown"
            ),
            "page": item.get(
                "page",
                "Unknown"
            )
        }


        if source not in sources:
            sources.append(source)


    return {
        "answer": answer,
        "sources": sources
    }