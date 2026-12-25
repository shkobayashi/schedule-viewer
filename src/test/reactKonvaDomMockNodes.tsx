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

export type KonvaPointerProps = {
  listening?: boolean;
  draggable?: boolean;
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  fill?: string;
  text?: string;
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

type KonvaDomDataAttributes = {
  "data-konva-node"?: string;
  "data-konva-dash"?: string;
  "data-konva-draggable"?: string;
  "data-konva-fill"?: string;
  "data-konva-x"?: string;
  "data-konva-y"?: string;
  "data-konva-width"?: string;
  "data-konva-height"?: string;
  "data-konva-text"?: string;
};

type KonvaDomElementProps = React.HTMLAttributes<HTMLElement> & KonvaDomDataAttributes;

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
  domProps: KonvaDomElementProps;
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

  const dataProps: KonvaDomDataAttributes = {
    "data-konva-node": nodeName,
  };
  if (props.dash != null) {
    dataProps["data-konva-dash"] = JSON.stringify(props.dash);
  }
  if (props.draggable === true) {
    dataProps["data-konva-draggable"] = "true";
  }
  if (props.fill !== undefined) {
    dataProps["data-konva-fill"] = String(props.fill);
  }
  if (typeof props.x === "number") {
    dataProps["data-konva-x"] = String(props.x);
  }
  if (typeof props.y === "number") {
    dataProps["data-konva-y"] = String(props.y);
  }
  if (typeof props.width === "number") {
    dataProps["data-konva-width"] = String(props.width);
  }
  if (typeof props.height === "number") {
    dataProps["data-konva-height"] = String(props.height);
  }
  if (props.text !== undefined) {
    dataProps["data-konva-text"] = String(props.text);
  }

  if (!effectiveListening) {
    return {
      effectiveListening,
      domProps: dataProps,
      providerValue: false,
    };
  }

  const domProps: KonvaDomElementProps = {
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

export function KonvaMockStage({ children }: { children?: React.ReactNode }) {
  return (
    <ListeningContext.Provider value={true}>
      <div className="konvajs-content">
        <canvas data-listening="false" />
        <canvas data-listening="true" data-top-listening-canvas="" />
        {children}
      </div>
    </ListeningContext.Provider>
  );
}

export function KonvaContainer({
  nodeName,
  pointerProps,
  children,
}: {
  nodeName: string;
  pointerProps: KonvaPointerProps;
  children?: React.ReactNode;
}) {
  const { domProps, providerValue } = useKonvaDomHandlers(pointerProps, nodeName);
  return (
    <ListeningContext.Provider value={providerValue}>
      <div {...domProps}>{children}</div>
    </ListeningContext.Provider>
  );
}

export function KonvaLeaf({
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