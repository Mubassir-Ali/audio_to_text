# Asynchronous Audio Transcription Pipeline

A production-ready, non-blocking asynchronous audio transcription service built with **Node.js**, **TypeScript**, **Express**, **BullMQ (Redis)**, **FFmpeg**, and **Google Gemini 2.5 Flash**.

---

## 🏗️ Architecture & Core Design Decisions

### 1. Asynchronous Job Processing (`202 Accepted` Pattern)
* **The Problem:** Audio transcription and AI inference are resource-heavy, long-running tasks. Synchronous HTTP requests would inevitably cause client-side timeout errors.
* **The Solution:** The API accepts the file upload via **Multer**, immediately writes it to local storage, enqueues a background job using **BullMQ** backed by **Redis**, and instantly responds with a `202 Accepted` status and a unique `jobId`. This keeps the Express event loop completely unblocked.

### 2. Handling Long Audio Files & Format Normalization
* **Universal Conversion:** To handle diverse incoming formats (MP3, M4A, WAV, etc.), **FFmpeg** standardizes all inputs into a uniform, speech-optimized target format (**16kHz, mono PCM WAV**).
* **Chunking & Time Stitching:** For long audio files, the service splits the file into manageable segments to stay within AI context limits, calculating cumulative time offsets so timestamped segments align seamlessly with the original audio.

### 3. Structured AI Output via Google Gemini
* Instead of unstructured raw text, the integration leverages Google Gemini's native `responseSchema` configuration. This strictly enforces a JSON output containing precise start and end timestamps (`MM:SS`) paired with transcribed text segments when requested.

### 4. Efficient Unified Status & Result Polling
* The `GET {{baseUrl}}/transcribe/:jobId` route queries BullMQ for real-time progress (`waiting`, `active`, `completed`, `failed`). 
* Once `completed`, it directly embeds and returns the final structured transcription payload (`job.returnvalue`), sparing the client from making a secondary HTTP round-trip.

### 5. Resource Hygiene & Disk Management
* To prevent disk bloat from temporary files in `os.tmpdir()`, guaranteed `finally` blocks automatically unlink (`fs.unlinkSync`) raw uploads, normalized WAVs, and chunk files as soon as a job finishes or fails.

---

## 🚀 API Endpoints

### 1. Submit Audio for Transcription
* **Endpoint:** `POST {{baseUrl}}/transcribe`
* **Query Parameters (Optional):** `timestamps=true` (enables structured segment timestamps)
* **Body:** `multipart/form-data` with key `audio` (file)
* **Response (`202 Accepted`):**
  ```json
  {
    "success": true,
    "message": "Audio file accepted and queued for background processing.",
    "jobId": "14"
  }
  ```

### 2. Check Status & Retrieve Results
* **Endpoint:** `GET {{baseUrl}}/transcribe/:jobId` (e.g., `GET {{baseUrl}}/transcribe/12`)
* **Response (While Processing):**
  ```json
  {
    "state": "active",
    "progress": 45
  }
  ```
* **Response (When Completed):**
  ```json
  {
    "state": "completed",
    "progress": 100,
    "result": {
      "segments": [
        { "start": "00:00", "end": "00:05", "text": "Welcome to the assessment." }
      ]
    }
  }
  ```

---

## 🛠️ Tech Stack
* **Runtime:** Node.js, TypeScript
* **Framework:** Express.js
* **Queue & Concurrency:** BullMQ, Redis
* **Media Processing:** FFmpeg, Multer
* **AI Model:** Google Gemini (`gemini-2.5-flash`)