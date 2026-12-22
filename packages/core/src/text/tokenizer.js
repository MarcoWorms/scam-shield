const textEncoder = new TextEncoder();

export class CompactSubwordTokenizer {
  constructor(config) {
    this.vocab = config.vocab || {};
    this.unkId = config.unk_id ?? 0;
    this.clsId = config.cls_id ?? config.bos_id ?? 2;
    this.sepId = config.sep_id ?? config.eos_id ?? 3;
    this.padId = config.pad_id ?? 0;
    this.maxLength = config.max_length ?? 256;
    this.lowercase = Boolean(config.lowercase);
    this.prefixMarker = config.prefix_marker ?? "\u2581";
    this.byteFallback = config.byte_fallback !== false;
    this.maxTokenChars = config.max_token_chars ?? 24;
  }

  encodePiece(piece) {
    if (this.vocab[piece] !== undefined) {
      return [this.vocab[piece]];
    }
    const ids = [];
    let i = 0;
    while (i < piece.length) {
      let matchedId = null;
      let matchedLen = 0;
      const maxEnd = Math.min(piece.length, i + this.maxTokenChars);
      for (let end = maxEnd; end > i; end--) {
        const sub = piece.slice(i, end);
        const id = this.vocab[sub];
        if (id !== undefined) {
          matchedId = id;
          matchedLen = end - i;
          break;
        }
      }
      if (matchedId !== null) {
        ids.push(matchedId);
        i += matchedLen;
      } else if (this.byteFallback) {
        const bytes = textEncoder.encode(piece[i]);
        for (const b of bytes) {
          const hex = `<0x${b.toString(16).toUpperCase().padStart(2, "0")}>`;
          ids.push(this.vocab[hex] ?? this.unkId);
        }
        i += 1;
      } else {
        ids.push(this.unkId);
        i += 1;
      }
    }
    return ids;
  }

  encode(rawText = "", maxLength = this.maxLength) {
    let text = String(rawText).normalize("NFKC").trim();
    if (this.lowercase) text = text.toLowerCase();
    const words = text ? text.split(/\s+/) : [];
    const tokenIds = [this.clsId];

    for (const word of words) {
      const piece = `${this.prefixMarker}${word}`;
      const pieceIds = this.encodePiece(piece);
      for (const id of pieceIds) {
        if (tokenIds.length >= maxLength - 1) break;
        tokenIds.push(id);
      }
      if (tokenIds.length >= maxLength - 1) break;
    }

    tokenIds.push(this.sepId);
    const attentionMask = new BigInt64Array(tokenIds.length);
    const inputIds = new BigInt64Array(tokenIds.length);
    for (let i = 0; i < tokenIds.length; i++) {
      inputIds[i] = BigInt(tokenIds[i]);
      attentionMask[i] = 1n;
    }
    return {
      inputIds,
      attentionMask,
      length: tokenIds.length,
    };
  }
}
