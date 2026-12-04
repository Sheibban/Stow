import * as Slot from '@rn-primitives/slot';
import { clsx } from 'clsx';
import { createContext, useContext, type ComponentProps } from 'react';
import { Text as NativeText } from 'react-native';
import { twMerge } from 'tailwind-merge';

const TextClassContext = createContext<string | undefined>(undefined);

type TextProps = ComponentProps<typeof NativeText> & { asChild?: boolean };

function Text({ asChild = false, className, ...props }: TextProps) {
  const inheritedClassName = useContext(TextClassContext);
  const Component = asChild ? Slot.Text : NativeText;

  return (
    <Component
      className={twMerge(clsx('text-base text-foreground', inheritedClassName, className))}
      {...props}
    />
  );
}

export { Text, TextClassContext };
