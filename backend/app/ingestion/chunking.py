def split_text(text, size=200, overlap=40, limit=300):
    words = text.split()
    if len(words) <= limit:
        return [text]
    step = size - overlap
    pieces = []
    start = 0
    while start < len(words):
        pieces.append(" ".join(words[start:start + size]))
        if start + size >= len(words):
            break
        start += step
    return pieces