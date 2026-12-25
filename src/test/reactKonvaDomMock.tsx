import React, { createContext, useContext, useRef } from "react";

export type KonvaDragTarget = {
  x: () => number;
  position: (pos: { x: number; y: number }) => void;
};

export type KonvaHandler = (e: {
  cancelBubble: boolean;
  evt: MouseEvent;
  target: KonvaDragTarget;
}) => void;

type KonvaPointerProps = {
  listening?: boolean;
  draggable?: boolean;
  x?: number;
  y?: number;
  dash?: readonly number[];
  onClick?: KonvaHandler;
  onDblClick?: KonvaHandler;
  onTap?: KonvaHandler;
  onDblTap?: KonvaHandler;
  onMouseEnter?: KonvaHandler;
  onMouseLeave?: KonvaHandler;
  onMouseDown?: KonvaHandler;
  onMouseUp?: KonvaHandler;
  onMouseMove?: KonvaHandler;
  onDragStart?: KonvaHandler;
  onDragMove?: KonvaHandler;
  onDragEnd?: KonvaHandler;
  onContextMenu?: KonvaHandler;
};

const ListeningContext = createContext(true);

function useEffectiveListening(listening?: boolean): boolean {
  const parentListening = useContext(ListeningContext);
  if (!parentListening) return false;
  return listening !== false;
}

function useDragTarget(
  x: number,
  y: number,
  dragActiveRef: React.MutableRefObject<boolean>,
): KonvaDragTarget {
  const stateRef = useRef({ x, y });
  const dragPointerOriginRef = useRef({ startX: 0, startClientX: 0 });
  if (!dragActiveRef.current) {
    stateRef.current.x = x;
    stateRef.current.y = y;
  }
  const targetRef = useRef<KonvaDragTarget | null>(null);
  if (targetRef.current == null) {
    targetRef.current = {
      x: () => stateRef.current.x,
      position: (pos) => {
        stateRef.current.x = pos.x;
        stateRef.current.y = pos.y;
      },
    };
  }
  return Object.assign(targetRef.current, {
    beginDragPointer(clientX: number) {
      dragPointerOriginRef.current = {
        startX: stateRef.current.x,
        startClientX: clientX,
      };
    },
    applyDragPointer(clientX: number) {
      const origin = dragPointerOriginRef.current;
      stateRef.current.x = origin.startX + (clientX - origin.startClientX);
    },
  }) as KonvaDragTarget & {
    beginDragPointer: (clientX: number) => void;
    applyDragPointer: (clientX: number) => void;
  };
}

function callKonvaHandler(
  handler: KonvaHandler | undefined,
  nativeEvent: MouseEvent,
  target: KonvaDragTarget,
): void {
  handler?.({
    cancelBubble: false,
    evt: nativeEvent,
    target,
  });
}

function useKonvaDomHandlers(
  props: KonvaPointerProps,
  nodeName: string,
): {
  effectiveListening: boolean;
  domProps: React.HTMLAttributes<HTMLElement>;
  providerValue: boolean;
} {
  const effectiveListening = useEffectiveListening(props.listening);
  const x = typeof props.x === "number" ? props.x : 0;
  const y = typeof props.y === "number" ? props.y : 0;
  const dragActiveRef = useRef(false);
  const target = useDragTarget(x, y, dragActiveRef);
  const dragTarget = target as KonvaDragTarget & {
    beginDragPointer: (clientX: number) => void;
    applyDragPointer: (clientX: number) => void;
  };

  const dataProps: React.HTMLAttributes<HTMLElement> = {
    "data-konva-node": nodeName,
  };
  if (props.dash != null) {
    dataProps["data-konva-dash"] = JSON.stringify(props.dash);
  }
  if (props.draggable === true) {
    dataProps["data-konva-draggable"] = "true";
  }

  if (!effectiveListening) {
    return {
      effectiveListening,
      domProps: dataProps,
      providerValue: false,
    };
  }

  const domProps: React.HTMLAttributes<HTMLElement> = {
    ...dataProps,
    onMouseEnter: (domEvt) => {
      callKonvaHandler(props.onMouseEnter, domEvt.nativeEvent, target);
    },
    onMouseLeave: (domEvt) => {
      callKonvaHandler(props.onMouseLeave, domEvt.nativeEvent, target);
    },
    onMouseDown: (domEvt) => {
      callKonvaHandler(props.onMouseDown, domEvt.nativeEvent, target);
      if (props.draggable === true) {
        dragActiveRef.current = true;
        dragTarget.beginDragPointer(domEvt.clientX);
        callKonvaHandler(props.onDragStart, domEvt.nativeEvent, target);
      }
    },
    onMouseMove: (domEvt) => {
      callKonvaHandler(props.onMouseMove, domEvt.nativeEvent, target);
      if (props.draggable === true && dragActiveRef.current) {
        dragTarget.applyDragPointer(domEvt.clientX);
        callKonvaHandler(props.onDragMove, domEvt.nativeEvent, target);
      }
    },
    onMouseUp: (domEvt) => {
      callKonvaHandler(props.onMouseUp, domEvt.nativeEvent, target);
      if (props.draggable === true && dragActiveRef.current) {
        dragActiveRef.current = false;
        callKonvaHandler(props.onDragEnd, domEvt.nativeEvent, target);
      }
    },
    onClick: (domEvt) => {
      callKonvaHandler(props.onClick, domEvt.nativeEvent, target);
      callKonvaHandler(props.onTap, domEvt.nativeEvent, target);
    },
    onDoubleClick: (domEvt) => {
      callKonvaHandler(props.onDblClick, domEvt.nativeEvent, target);
      callKonvaHandler(props.onDblTap, domEvt.nativeEvent, target);
    },
    onContextMenu: (domEvt) => {
      callKonvaHandler(props.onContextMenu, domEvt.nativeEvent, target);
    },
  };

  return { effectiveListening, domProps, providerValue: effectiveListening };
}

function KonvaContainer({
  nodeName,
  props,
  children,
}: {
  nodeName: string;
  props: KonvaPointerProps & { children?: React.ReactNode };
  children?: React.ReactNode;
}) {
  const { children: _ignore, ...pointerProps } = props;
  const { domProps, providerValue } = useKonvaDomHandlers(pointerProps, nodeName);
  return (
    <ListeningContext.Provider value={providerValue}>
      <div {...domProps}>{children}</div>
    </ListeningContext.Provider>
  );
}

function KonvaLeaf({
  nodeName,
  props,
}: {
  nodeName: string;
  props: KonvaPointerProps;
}) {
  const { domProps, providerValue } = useKonvaDomHandlers(props, nodeName);
  return (
    <ListeningContext.Provider value={providerValue}>
      <div {...domProps} />
    </ListeningContext.Provider>
  );
}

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
    <ListeningContext.Provider value={true}>
      <div className="konvajs-content">
        <canvas data-listening="false" />
        <canvas data-listening="true" data-top-listening-canvas="" />
        {children}
      </div>
    </ListeningContext.Provider>
  );

  const Layer = (props: KonvaPointerProps & { children?: React.ReactNode }) => (
    <KonvaContainer nodeName="Layer" props={props}>
      {props.children}
    </KonvaContainer>
  );

  const Group = (props: KonvaPointerProps & { children?: React.ReactNode }) => (
    <KonvaContainer nodeName="Group" props={props}>
      {props.children}
    </KonvaContainer>
  );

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