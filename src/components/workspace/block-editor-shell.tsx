"use client";

import dynamic from "next/dynamic";
import type {
  BlockEditorProps,
} from "@blocksmith/editor";

const BlockEditorClient = dynamic(
  () => import("@blocksmith/editor").then((mod) => mod.BlockEditor),
  {
    ssr: false,
  },
);

export function BlockEditorShell(props: BlockEditorProps) {
  return <BlockEditorClient {...props} />;
}
