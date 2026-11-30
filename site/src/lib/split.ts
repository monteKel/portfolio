// Quebra um texto em palavras e caracteres para animar letra a letra (o texto inteiro vai junto,
// escondido da tela, para leitor de tela). Palavra com kanji/kana vira um caractere por "palavra":
// em japonês a linha pode quebrar entre quaisquer dois caracteres.

export interface Seg {
  /** espaço antes desta palavra */
  gap: boolean;
  chars: string[];
}

const CJK = /[　-ヿ㐀-鿿＀-￯]/;

export function split(text: string): Seg[] {
  const out: Seg[] = [];
  text
    .split(/\s+/)
    .filter(Boolean)
    .forEach((word, wi) => {
      if (!CJK.test(word)) {
        out.push({ gap: wi > 0, chars: [...word] });
        return;
      }
      // sequências latinas dentro da palavra (ex.: "F1", "NEMO") ficam inteiras
      const parts = word.match(/[A-Za-z0-9.+#-]+|./gu) ?? [];
      parts.forEach((p, pi) => out.push({ gap: wi > 0 && pi === 0, chars: [...p] }));
    });
  return out;
}
