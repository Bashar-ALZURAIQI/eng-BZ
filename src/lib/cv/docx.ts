import {
  AlignmentType,
  Document,
  ExternalHyperlink,
  HeadingLevel,
  ImageRun,
  Packer,
  Paragraph,
  TextRun,
} from "docx";
import sharp from "sharp";
import { cvContentSections, type CvDocument } from "./document.ts";

const accent = {
  technical: "075985",
  ats: "222222",
  academic: "424242",
  signature: "122739",
  editorial: "24605A",
  compact: "68521E",
};

export async function renderCvDocx(data: CvDocument) {
  const rightToLeft = data.locale === "ar";
  const alignment = rightToLeft ? AlignmentType.RIGHT : AlignmentType.LEFT;
  const color = accent[data.template];
  const paragraph = (
    value: string,
    heading?: (typeof HeadingLevel)[keyof typeof HeadingLevel],
  ) =>
    new Paragraph({
      heading,
      alignment,
      bidirectional: rightToLeft,
      keepNext: Boolean(heading),
      spacing: { after: 110 },
      children: value.split(/\r\n|\r|\n/).map(
        (text, index) =>
          new TextRun({
            text,
            rightToLeft,
            font: "Arial",
            break: index ? 1 : 0,
            ...(heading ? { color } : {}),
          }),
      ),
    });
  const paragraphs = [
    paragraph(data.name, HeadingLevel.TITLE),
    ...[data.target, data.config.position, data.config.location]
      .filter((value): value is string => Boolean(value))
      .map((value) => paragraph(value)),
  ];
  if (data.photo) {
    const bytes = await sharp(Buffer.from(data.photo.split(",")[1], "base64"), {
      limitInputPixels: 24_000_000,
    })
      .resize(96, 115, { fit: "cover" })
      .png()
      .toBuffer();
    paragraphs.splice(
      1,
      0,
      new Paragraph({
        alignment,
        children: [
          new ImageRun({
            data: bytes,
            type: "png",
            transformation: { width: 96, height: 115 },
          }),
        ],
      }),
    );
  }
  for (const { label, url } of [
    ...(data.config.links ?? []),
    ...(data.config.resolvedLinks ?? []),
  ]) {
    paragraphs.push(
      new Paragraph({
        alignment,
        bidirectional: rightToLeft,
        children: [
          new ExternalHyperlink({
            link: url,
            children: [
              new TextRun({ text: label, style: "Hyperlink", rightToLeft }),
            ],
          }),
        ],
      }),
    );
  }
  if (data.config.summary) {
    const heading = {
      en: "Professional Summary",
      ar: "الملخص المهني",
      tr: "Mesleki Özet",
    }[data.locale];
    paragraphs.push(
      paragraph(heading, HeadingLevel.HEADING_1),
      paragraph(data.config.summary),
    );
  }
  for (const section of cvContentSections(data)) {
    paragraphs.push(paragraph(section.label, HeadingLevel.HEADING_1));
    for (const row of section.rows) {
      paragraphs.push(
        paragraph(row.title, HeadingLevel.HEADING_2),
        paragraph(row.description),
      );
    }
  }
  return Packer.toBuffer(
    new Document({
      title: data.name,
      sections: [
        {
          properties: {
            page: {
              size: { width: 11906, height: 16838 },
              margin: { top: 907, bottom: 907, left: 907, right: 907 },
            },
          },
          children: paragraphs,
        },
      ],
    }),
  );
}
