import React, {
  createContext,
  forwardRef,
  useContext,
  useEffect,
  useImperativeHandle,
  useRef,
} from "react";

export type KonvaDragTarget = {
  x: () => number;
  position: (pos: { x: number; y: number }) => void;
  getLayer?: () => { batchDraw: () => void };
};

export type KonvaHandler = (e: {
  cancelBubble: boolean;
  evt: MouseEvent;
  target: KonvaDragTarget;
}) => void;

export type KonvaPointerProps = {
  listening?: boolean;
  draggable?: boolean;
  name?: string;
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  fill?: string;
  text?: string;
  dash?: readonly number[];
  stroke?: string;
  strokeWidth?: number;
  fill?: string;
  pointerLength?: number;
  pointerWidth?: number;
  opacity?: number;
  points?: readonly number[];
  lineJoin?: string;
  lineCap?: string;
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
  "data-konva-name"?: string;
  "data-konva-x"?: string;
  "data-konva-y"?: string;
  "data-konva-width"?: string;
  "data-konva-height"?: string;
  "data-konva-fill"?: string;
  "data-konva-text"?: string;
  "data-konva-dash"?: string;
  "data-konva-draggable"?: string;
  "data-konva-stroke"?: string;
  "data-konva-stroke-width"?: string;
  "data-konva-fill"?: string;
  "data-konva-pointer-length"?: string;
  "data-konva-pointer-width"?: string;
  "data-konva-opacity"?: string;
  "data-konva-points"?: string;
  "data-konva-line-join"?: string;
  "data-konva-line-cap"?: string;
};

type KonvaDomElementProps = React.HTMLAttributes<HTMLElement> & KonvaDomDataAttributes;

const ListeningContext = createContext(true);

export type KonvaMockNode = {
  x: (value?: number) => number | KonvaMockNode;
  position: (pos: { x: number; y: number }) => void;
  width?: (value?: number) => number | KonvaMockNode;
  getRelativePointerPosition?: () => { x: number; y: number } | null;
  getLayer?: () => { batchDraw: () => void };
};

export type KonvaMockDomElement = HTMLElement & { konvaMockNode?: KonvaMockNode };

function useKonvaMockNode(
  pointerProps: KonvaPointerProps,
  nodeName: string,
  domRef: React.RefObject<HTMLElement | null>,
): KonvaMockNode {
  const x = typeof pointerProps.x === "number" ? pointerProps.x : 0;
  const y = typeof pointerProps.y === "number" ? pointerProps.y : 0;
  const initialWidth = typeof pointerProps.width === "number" ? pointerProps.width : 0;
  const stateRef = useRef({ x, y, width: initialWidth });
  const nodeRef = useRef<KonvaMockNode | null>(null);
  if (nodeRef.current == null) {
    const node: KonvaMockNode = {
      x(value?: number) {
        if (value !== undefined) {
          stateRef.current.x = value;
          return node;
        }
        return stateRef.current.x;
      },
      position(pos) {
        stateRef.current.x = pos.x;
        stateRef.current.y = pos.y;
      },
      getLayer() {
        return { batchDraw: () => {} };
      },
    };
    if (nodeName === "Group") {
      node.getRelativePointerPosition = () => null;
    }
    if (nodeName === "Rect") {
      node.width = (value?: number) => {
        if (value !== undefined) {
          stateRef.current.width = value;
          domRef.current?.setAttribute("data-konva-width", String(value));
          return node;
        }
        return stateRef.current.width;
      };
    }
    nodeRef.current = node;
  }
  const node = nodeRef.current;
  useEffect(() => {
    stateRef.current.x = x;
    stateRef.current.y = y;
    domRef.current?.setAttribute("data-konva-x", String(x));
    domRef.current?.setAttribute("data-konva-y", String(y));
  }, [domRef, x, y]);
  useEffect(() => {
    if (nodeName !== "Rect") return;
    const w = typeof pointerProps.width === "number" ? pointerProps.width : stateRef.current.width;
    stateRef.current.width = w;
    domRef.current?.setAttribute("data-konva-width", String(w));
  }, [domRef, nodeName, pointerProps.width]);
  useEffect(() => {
    const el = domRef.current;
    if (!el) return;
    if (pointerProps.name != null) {
      el.setAttribute("data-konva-name", pointerProps.name);
    } else {
      el.removeAttribute("data-konva-name");
    }
    if (typeof pointerProps.height === "number") {
      el.setAttribute("data-konva-height", String(pointerProps.height));
    } else {
      el.removeAttribute("data-konva-height");
    }
    if (pointerProps.fill != null) {
      el.setAttribute("data-konva-fill", String(pointerProps.fill));
    } else {
      el.removeAttribute("data-konva-fill");
    }
    if (pointerProps.text != null) {
      el.setAttribute("data-konva-text", pointerProps.text);
    } else {
      el.removeAttribute("data-konva-text");
    }
  }, [
    domRef,
    pointerProps.fill,
    pointerProps.height,
    pointerProps.name,
    pointerProps.text,
  ]);
  return node;
}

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
      getLayer() {
        return { batchDraw: () => {} };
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
  if (props.stroke != null) {
    dataProps["data-konva-stroke"] = props.stroke;
  }
  if (props.strokeWidth != null) {
    dataProps["data-konva-stroke-width"] = String(props.strokeWidth);
  }
  if (props.fill != null) {
    dataProps["data-konva-fill"] = props.fill;
  }
  if (props.pointerLength != null) {
    dataProps["data-konva-pointer-length"] = String(props.pointerLength);
  }
  if (props.pointerWidth != null) {
    dataProps["data-konva-pointer-width"] = String(props.pointerWidth);
  }
  if (props.opacity != null) {
    dataProps["data-konva-opacity"] = String(props.opacity);
  }
  if (props.points != null) {
    dataProps["data-konva-points"] = JSON.stringify(props.points);
  }
  if (props.lineJoin != null) {
    dataProps["data-konva-line-join"] = props.lineJoin;
  }
  if (props.lineCap != null) {
    dataProps["data-konva-line-cap"] = props.lineCap;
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

export const KonvaContainer = forwardRef(function KonvaContainer(
  {
    nodeName,
    pointerProps,
    children,
  }: {
    nodeName: string;
    pointerProps: KonvaPointerProps;
    children?: React.ReactNode;
  },
  ref: React.Ref<KonvaMockNode | null>,
) {
  const domRef = useRef<HTMLElement | null>(null);
  const konvaNode = useKonvaMockNode(pointerProps, nodeName, domRef);
  useImperativeHandle(ref, () => konvaNode, [konvaNode]);
  const { domProps, providerValue } = useKonvaDomHandlers(pointerProps, nodeName);
  const setDomRef = (el: HTMLElement | null) => {
    domRef.current = el;
    if (el) {
      (el as KonvaMockDomElement).konvaMockNode = konvaNode;
    }
  };
  return (
    <ListeningContext.Provider value={providerValue}>
      <div ref={setDomRef} {...domProps}>
        {children}
      </div>
    </ListeningContext.Provider>
  );
});

export const KonvaLeaf = forwardRef(function KonvaLeaf(
  {
    nodeName,
    props,
  }: {
    nodeName: string;
    props: KonvaPointerProps;
  },
  ref: React.Ref<KonvaMockNode | null>,
) {
  const domRef = useRef<HTMLElement | null>(null);
  const konvaNode = useKonvaMockNode(props, nodeName, domRef);
  useImperativeHandle(ref, () => konvaNode, [konvaNode]);
  const { domProps, providerValue } = useKonvaDomHandlers(props, nodeName);
  const setDomRef = (el: HTMLElement | null) => {
    domRef.current = el;
    if (el) {
      (el as KonvaMockDomElement).konvaMockNode = konvaNode;
    }
  };
  return (
    <ListeningContext.Provider value={providerValue}>
      <div ref={setDomRef} {...domProps} />
    </ListeningContext.Provider>
  );
});
