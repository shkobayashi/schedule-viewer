import type React from "react";
import {
  KonvaContainer,
  KonvaLeaf,
  KonvaMockStage,
  type KonvaPointerProps,
} from "./reactKonvaDomMockNodes";

export type { KonvaDragTarget, KonvaHandler } from "./reactKonvaDomMockNodes";

export type ReactKonvaDomMockModule = {
  Stage: (props: { children?: React.ReactNode }) => React.JSX.Element;
  Layer: (props: KonvaPointerProps & { children?: React.ReactNode }) => React.JSX.Element;
  Group: (props: KonvaPointerProps & { children?: React.ReactNode }) => React.JSX.Element;
  Rect: (props: KonvaPointerProps) => React.JSX.Element;
  Line: (props: KonvaPointerProps) => React.JSX.Element;
  Text: (props: KonvaPointerProps) => React.JSX.Element;
  Arrow: (props: KonvaPointerProps) => React.JSX.Element;
  RegularPolygon: (props: KonvaPointerProps) => React.JSX.Element;
  Shape: (props: KonvaPointerProps) => React.JSX.Element;
};

export function createReactKonvaDomMock(): ReactKonvaDomMockModule {
  const Stage = ({ children }: { children?: React.ReactNode }) => (
    <KonvaMockStage>{children}</KonvaMockStage>
  );

  const Layer = (props: KonvaPointerProps & { children?: React.ReactNode }) => {
    const { children, ...pointerProps } = props;
    return (
      <KonvaContainer nodeName="Layer" pointerProps={pointerProps}>
        {children}
      </KonvaContainer>
    );
  };

  const Group = (props: KonvaPointerProps & { children?: React.ReactNode }) => {
    const { children, ...pointerProps } = props;
    return (
      <KonvaContainer nodeName="Group" pointerProps={pointerProps}>
        {children}
      </KonvaContainer>
    );
  };

  const Rect = (props: KonvaPointerProps) => <KonvaLeaf nodeName="Rect" props={props} />;
  const Line = (props: KonvaPointerProps) => <KonvaLeaf nodeName="Line" props={props} />;
  const Text = (props: KonvaPointerProps) => <KonvaLeaf nodeName="Text" props={props} />;
  const Arrow = (props: KonvaPointerProps) => <KonvaLeaf nodeName="Arrow" props={props} />;
  const RegularPolygon = (props: KonvaPointerProps) => (
    <KonvaLeaf nodeName="RegularPolygon" props={props} />
  );
  const Shape = (props: KonvaPointerProps) => <KonvaLeaf nodeName="Shape" props={props} />;

  return {
    Stage,
    Layer,
    Group,
    Rect,
    Line,
    Text,
    Arrow,
    RegularPolygon,
    Shape,
  };
}