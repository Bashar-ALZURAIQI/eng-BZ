import { Fragment } from "react";
import Image from "next/image";
import {
  isLocalPath,
  isRichContent,
  isSafeRichLink,
  type InlineContent,
  type RichBlock,
} from "../lib/content/rich";

type PublicDerivative = { src: string; width: number; height: number };

function Inline({ content }: { content: InlineContent }) {
  return content.map((part, index) => (
    <Fragment key={index}>
      {typeof part === "string" ? (
        part
      ) : isSafeRichLink(part.href) ? (
        <a className="ui-link" href={part.href}>
          <bdi>{part.text}</bdi>
        </a>
      ) : (
        part.text
      )}
    </Fragment>
  ));
}

export function RichContent({
  blocks,
  asset,
}: {
  blocks: readonly RichBlock[];
  asset?: (assetId: string) => PublicDerivative | undefined;
}) {
  if (!isRichContent(blocks)) return null;
  return (
    <div className="rich-content">
      {blocks.map((block, index) => {
        switch (block.type) {
          case "heading":
            return block.level === 3 ? (
              <h3 key={index}>{block.text}</h3>
            ) : (
              <h4 key={index}>{block.text}</h4>
            );
          case "paragraph":
            return (
              <p key={index}>
                <Inline content={block.content} />
              </p>
            );
          case "quote":
            return (
              <blockquote key={index}>
                <Inline content={block.content} />
              </blockquote>
            );
          case "list": {
            const List = block.ordered ? "ol" : "ul";
            return (
              <List key={index}>
                {block.items.map((item, itemIndex) => (
                  <li key={itemIndex}>
                    <Inline content={item} />
                  </li>
                ))}
              </List>
            );
          }
          case "image": {
            const image = asset?.(block.assetId);
            if (
              !image ||
              !isLocalPath(image.src) ||
              image.width <= 0 ||
              image.height <= 0
            )
              return null;
            return (
              <figure key={index}>
                <Image
                  src={image.src}
                  width={image.width}
                  height={image.height}
                  alt={block.alt}
                  unoptimized
                />
                {block.caption ? (
                  <figcaption>{block.caption}</figcaption>
                ) : null}
              </figure>
            );
          }
          case "table":
            return (
              <div
                className="rich-scroll"
                role="region"
                aria-label={block.caption}
                tabIndex={0}
                key={index}
              >
                <table>
                  <caption>{block.caption}</caption>
                  <thead>
                    <tr>
                      {block.headers.map((header, column) => (
                        <th scope="col" key={column}>
                          {header}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {block.rows.map((row, rowIndex) => (
                      <tr key={rowIndex}>
                        {row.map((cell, column) => (
                          <td key={column}>
                            <bdi>{cell}</bdi>
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
          case "code":
            return (
              <pre dir="ltr" tabIndex={0} key={index}>
                <code>{block.code}</code>
              </pre>
            );
        }
      })}
    </div>
  );
}
