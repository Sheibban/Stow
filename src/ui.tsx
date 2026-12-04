import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, TextInput, View } from 'react-native';
import { Text } from '../components/ui/text';
import { labelText } from './domain';

export function Title({children}:{children:ReactNode}) {
  return <Text accessibilityRole="header" className="mb-3 text-3xl font-bold tracking-tight">{children}</Text>;
}
export function Panel({children}:{children:ReactNode}) {
  return <View className="gap-4 rounded-xl border border-border bg-card shadow-sm p-5 md:p-6">{children}</View>;
}
export function Button({title,onPress,disabled=false,primary=false}:{title:string;onPress:()=>void;disabled?:boolean;primary?:boolean}) {
  return <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress}
    className={`self-start min-h-10 justify-center rounded-md border px-4 py-2.5 web:focus-visible:outline-none web:focus-visible:ring-2 web:focus-visible:ring-ring ${primary?'border-primary bg-primary':'border-input bg-card active:bg-muted web:hover:bg-muted'} ${disabled?'opacity-50':''}`}>
    <Text className={primary?'font-semibold text-primary-foreground':'font-semibold'}>{title}</Text>
  </Pressable>;
}
export function Field({label,value,onChange,placeholder,secure=false,multiline=false}:{label:string;value:string;onChange:(value:string)=>void;placeholder?:string;secure?:boolean;multiline?:boolean}) {
  return <View className="gap-1.5">
    <Text className="text-sm font-semibold">{label}</Text>
    <TextInput accessibilityLabel={label} value={value} onChangeText={onChange} placeholder={placeholder}
      secureTextEntry={secure} autoCapitalize="none" multiline={multiline}
      className="min-h-11 rounded-md border border-input bg-card px-3 py-2.5 text-base text-foreground placeholder:text-muted-foreground focus:border-ring web:focus-visible:outline-none web:focus-visible:ring-2 web:focus-visible:ring-ring" />
  </View>;
}
export function Choices({label,options,value,onChange}:{label:string;options:readonly (string|{id:string;name:string})[];value:string;onChange:(s:string)=>void}) {
  return <View className="gap-2">
    <Text className="text-sm font-semibold">{label}</Text>
    <View className="flex-row flex-wrap gap-2">{options.map(option=>{
      const id=typeof option==='string'?option:option.id;
      const name=typeof option==='string'?labelText(option):option.name;
      return <Pressable key={id} accessibilityRole="button" accessibilityState={{selected:id===value}} onPress={()=>onChange(id)}
        className={`rounded-md border px-3 py-2 web:focus-visible:outline-none web:focus-visible:ring-2 web:focus-visible:ring-ring ${id===value?'border-primary bg-primary':'border-input bg-card active:bg-muted web:hover:bg-muted'}`}>
        <Text className={id===value?'text-sm font-semibold text-primary-foreground':'text-sm text-muted-foreground'}>{name}</Text>
      </Pressable>;
    })}</View>
  </View>;
}
export function Feedback({error,busy=false}:{error?:unknown;busy?:boolean}) {
  const message = error && typeof error==='object' && 'message' in error ? String(error.message) : error ? String(error) : '';
  return <>{busy && <ActivityIndicator accessibilityLabel="Loading" className="text-primary"/>}
    {!!message && <Text accessibilityRole="alert" className="text-sm text-destructive">{message}</Text>}</>;
}
