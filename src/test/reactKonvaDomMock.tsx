import React, { forwardRef } from "react";
import type { ChartTextWidthMeasure } from "../features/bar/model/taskBarInsideLabel";
import {
  KonvaContainer,
  KonvaLeaf,
  KonvaMockStage,
  type KonvaMockNode,
  type KonvaPointerProps,
} from "./reactKonvaDomMockNodes";

export type { KonvaDragTarget, KonvaHandler } from "./reactKonvaDomMockNodes";

export type ReactKonvaDomMockOptions = {
  measureChartTextWidth?: ChartTextWidthMeasure;
};

export type ReactKonvaDomMockModule = {
  Stage: (props: { children?: React.ReactNode }) => React.JSX.Element;
  Layer: (props: KonvaPointerProps & { children?: React.ReactNode }) => React.JSX.Element;
  Group: React.ForwardRefExoticComponent<
    KonvaPointerProps & { children?: React.ReactNode } & React.RefAttributes<KonvaMockNode>
  >;
  Rect: React.ForwardRefExoticComponent<
    KonvaPointerProps & React.RefAttributes<KonvaMockNode>
  >;
  Line: (props: KonvaPointerProps) => React.JSX.Element;
  Text: (props: KonvaPointerProps) => React.JSX.Element;
  Arrow: (props: KonvaPointerProps) => React.JSX.Element;
  RegularPolygon: (props: KonvaPointerProps) => React.JSX.Element;
  Shape: (props: KonvaPointerProps) => React.JSX.Element;
};

let restoreCanvasCreateElement: (() => void) | null = null;

function createCanvas2dContextStub(measure: ChartTextWidthMeasure): CanvasRenderingContext2D {
  let fontSize = 10;
  const stub = {
    fillStyle: "",
    strokeStyle: "",
    lineWidth: 1,
    fillRect() {},
    beginPath() {},
    moveTo() {},
    lineTo() {},
    stroke() {},
    measureText(text: string) {
      return { width: measure(text, fontSize) } as unknown as TextMetrics;
    },
  };
  Object.defineProperty(stub, "font", {
    configurable: true,
    get() {
      return `${fontSize}px sans-serif`;
    },
    set(value: string) {
      const match = /^(\d+(?:\.\d+)?)px/.exec(value);
      if (match) {
        fontSize = Number(match[1]);
      }
    },
  });
  return stub as unknown as CanvasRenderingContext2D;
}

function patchCanvas2dMeasure(
  ctx: CanvasRenderingContext2D | null,
  measure: ChartTextWidthMeasure,
): CanvasRenderingContext2D {
  if (!ctx || typeof ctx.fillRect !== "function") {
    return createCanvas2dContextStub(measure);
  }
  let fontSize = 10;
  ctx.measureText = (text: string) => {
    const match = /^(\d+(?:\.\d+)?)px/.exec(ctx.font);
    if (match) {
      fontSize = Number(match[1]);
    }
    return { width: measure(text, fontSize) } as unknown as TextMetrics;
  };
  const fontDescriptor = Object.getOwnPropertyDescriptor(
    Object.getPrototypeOf(ctx) as CanvasRenderingContext2D,
    "font",
  );
  if (fontDescriptor?.set) {
    const originalFontSet = fontDescriptor.set;
    Object.defineProperty(ctx, "font", {
      configurable: true,
      enumerable: fontDescriptor.enumerable,
      get: fontDescriptor.get,
      set(value: string) {
        originalFontSet.call(ctx, value);
        const match = /^(\d+(?:\.\d+)?)px/.exec(value);
        if (match) {
          fontSize = Number(match[1]);
        }
      },
    });
  } else {
    Object.defineProperty(ctx, "font", {
      configurable: true,
      get() {
        return `${fontSize}px sans-serif`;
      },
      set(value: string) {
        const match = /^(\d+(?:\.\d+)?)px/.exec(value);
        if (match) {
          fontSize = Number(match[1]);
        }
      },
    });
  }
  return ctx;
}

function installCanvasTextMeasure(measure: ChartTextWidthMeasure): void {
  if (restoreCanvasCreateElement) {
    restoreCanvasCreateElement();
    restoreCanvasCreateElement = null;
  }
  const originalCreateElement = document.createElement.bind(document);
  document.createElement = ((tagName: string, options?: ElementCreationOptions) => {
    const el = originalCreateElement(tagName, options);
    if (String(tagName).toLowerCase() !== "canvas") {
      return el;
    }
    const canvas = el as HTMLCanvasElement;
    const originalGetContext = canvas.getContext.bind(canvas);
    canvas.getContext = ((contextId: string, ...rest: unknown[]) => {
      const ctx = originalGetContext(contextId, ...(rest as [])) as CanvasRenderingContext2D | null;
      if (contextId !== "2d") {
        return ctx;
      }
      return patchCanvas2dMeasure(ctx, measure);
    }) as typeof canvas.getContext;
    return canvas;
  }) as typeof document.createElement;
  restoreCanvasCreateElement = () => {
    document.createElement = originalCreateElement;
    restoreCanvasCreateElement = null;
  };
}

export function createReactKonvaDomMock(
  options?: ReactKonvaDomMockOptions,
): ReactKonvaDomMockModule {
  if (options?.measureChartTextWidth) {
    installCanvasTextMeasure(options.measureChartTextWidth);
  }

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

  const Group = forwardRef(function Group(
    props: KonvaPointerProps & { children?: React.ReactNode },
    ref: React.Ref<KonvaMockNode | null>,
  ) {
    const { children, ...pointerProps } = props;
    return (
      <KonvaContainer ref={ref} nodeName="Group" pointerProps={pointerProps}>
        {children}
      </KonvaContainer>
    );
  });

  const Rect = forwardRef(function Rect(
    props: KonvaPointerProps,
    ref: React.Ref<KonvaMockNode | null>,
  ) {
    return <KonvaLeaf ref={ref} nodeName="Rect" props={props} />;
  });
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