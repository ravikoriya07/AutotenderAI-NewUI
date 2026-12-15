export type ChatAction = { type: string; argument?: string };

export function parseTakeoffRequest(input: string): ChatAction | undefined {
  const text = input.trim().replace(/[.!?]+$/, "");
  const action = (type: string, argument?: string) => ({ type, argument });
  const opening = text.match(
    /^(?:please\s+)?(?:open|switch to|открой|открыть)\s+(?!(?:page|sheet|лист|страниц)\b)(.+)$/iu,
  );
  if (opening && !/^(?:лист|страниц|saved items)/i.test(opening[1]))
    return action("open", opening[1].replace(/^(?:drawing|черт[её]ж)\s+/i, ""));
  const find = text.match(
    /^(?:find text|find labels?|search (?:for )?|найди текст|найди надпись)\s*["“]?(.+?)["”]?$/i,
  );
  if (find) return action("findText", find[1]);
  if (
    /(?:printed|labelled|labeled|indicated|указан|подписан).*(?:areas?|площад)|(?:areas?|площад).*(?:printed|labelled|labeled|указан|подписан)/i.test(
      text,
    )
  )
    return action("printedAreas");
  if (/export|excel|выгруз|экспорт/i.test(text)) return action("export");
  if (/saved|totals?|summari[sz]e|сводк|сохран[её]н|итого/i.test(text))
    return action("summary");
  if (/next (?:page|sheet)|следующ.*(?:лист|страниц)/i.test(text))
    return action("page", "next");
  if (/previous (?:page|sheet)|предыдущ.*(?:лист|страниц)/i.test(text))
    return action("page", "previous");
  const page = text.match(/(?:sheet|page|лист|страниц[ауые]?)\s*(\d+)/i);
  if (page) return action("page", page[1]);
  const zoom = text.match(/(\d+)\s*%/);
  if (zoom && /zoom|масштаб|увелич|уменьш/i.test(text))
    return action("zoom", zoom[1]);
  if (/fit (?:drawing|sheet)|вписать|уместить/i.test(text))
    return action("zoom", "100");
  if (/^(?:save|сохрани)(?:\s|$)/i.test(text))
    return action(
      "save",
      text.replace(
        /^(?:save|сохрани)(?:\s+(?:measurement|it|замер))?(?:\s+(?:as|как))?\s*/i,
        "",
      ),
    );
  if (/find similar|найди похож|найти похож/i.test(text))
    return action("match");
  const length = text.match(
    /^(?:(?:set scale|known length|известная длина)\s*(?:to|is|=)?\s*)?(\d+(?:[.,]\d+)?)\s*(?:m|metres?|meters?|м|метр[а-я]*)$/i,
  );
  if (length) return action("scale", length[1].replace(",", "."));
  if (/calibrat|калибр/i.test(text)) return action("tool", "Calibrate");
  if (/auto.?count|\bcount\b|how many|сколько|посчитай|сосчитай/i.test(text))
    return action("tool", "Auto count");
  if (/door|двер/i.test(text)) return action("tool", "Doors");
  if (/room|комнат|помещени/i.test(text)) return action("tool", "Room fill");
  if (/area|площад/i.test(text)) return action("tool", "Area");
  if (/wall|стен/i.test(text)) return action("tool", "Wall");
  if (
    /which (?:sheet|drawing)|current (?:sheet|drawing)|какой (?:лист|чертёж)/i.test(
      text,
    )
  )
    return action("current");
}
